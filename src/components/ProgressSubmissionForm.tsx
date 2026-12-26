"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase";
import { prepareImageForUpload } from "@/lib/client-image";
import {
  getAllowedNextProgressStatuses,
  getDefaultNextProgressStatus,
  REPORT_LIMITS,
  REPORT_STATUS_LABELS,
  validateProgressInput,
  type ProgressStatus,
  type ReportStatus,
} from "@/lib/report-rules";

type Props = {
  reportId: string;
  currentStatus: ReportStatus;
  hasExistingBeforePhoto: boolean;
};

type SignedUpload = { bucket: string; objectKey: string; token: string };

export default function ProgressSubmissionForm({
  reportId,
  currentStatus,
  hasExistingBeforePhoto,
}: Props) {
  const router = useRouter();
  const allowedStatuses = getAllowedNextProgressStatuses(currentStatus);
  const [status, setStatus] = useState<ProgressStatus>(() =>
    getDefaultNextProgressStatus(currentStatus),
  );
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [progressText, setProgressText] = useState("");

  const requiresBefore =
    (status === "IN_PROGRESS" && !hasExistingBeforePhoto) ||
    (status === "COMPLETED" && !hasExistingBeforePhoto);
  const requiresAfter = status === "COMPLETED";
  const requiresSchedule = status === "SCHEDULED";

  async function operationWithTimeout<T>(operation: Promise<T>, timeoutMs: number, label: string) {
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timeoutId = setTimeout(
        () => reject(new Error(`${label} melewati batas waktu. Periksa koneksi, lalu coba lagi.`)),
        timeoutMs,
      );
    });
    try {
      return await Promise.race([operation, timeout]);
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
    }
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setProgressText("");

    const form = event.currentTarget;
    const formData = new FormData(form);
    const scheduleAt = String(formData.get("scheduleAt") || "").trim() || null;
    const note = String(formData.get("note") || "").trim();
    const before = form.querySelector<HTMLInputElement>('input[name="beforePhoto"]')?.files?.[0];
    const after = form.querySelector<HTMLInputElement>('input[name="afterPhoto"]')?.files?.[0];

    const preValidation = validateProgressInput({
      currentStatus,
      nextStatus: status,
      scheduleAt,
      note,
      hasExistingBeforePhoto,
      beforeObjectKey: before ? "pending" : "",
      afterObjectKey: after ? "pending" : "",
    });
    if (preValidation) {
      setError(preValidation);
      return;
    }

    const needsUpload = Boolean(before || after);
    const supabase = needsUpload ? createSupabaseBrowserClient() : null;
    if (needsUpload && !supabase) {
      setError("Konfigurasi Supabase publik belum tersedia.");
      return;
    }

    setPending(true);
    try {
      const upload = async (rawFile: File, label: string) => {
        setProgressText(`Memproses ${label}...`);
        const file = await prepareImageForUpload(rawFile);

        setProgressText(`Menyiapkan ${label}...`);
        const response = await operationWithTimeout(
          fetch("/api/media/upload-url", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              contentType: file.type,
              size: file.size,
              context: "progress",
              reportId,
            }),
          }),
          15000,
          `Penyiapan ${label}`,
        );
        const signed = (await response.json()) as SignedUpload & { error?: string };
        if (!response.ok) throw new Error(signed.error || "URL unggah foto tidak dapat dibuat.");

        setProgressText(`Mengunggah ${label}...`);
        const uploadOperation = supabase!.storage
          .from(signed.bucket)
          .uploadToSignedUrl(signed.objectKey, signed.token, file, {
            contentType: file.type,
            upsert: false,
          });
        const { error: uploadError } = await operationWithTimeout(
          uploadOperation,
          45000,
          `Unggah ${label}`,
        );
        if (uploadError) throw new Error(`Foto gagal diunggah: ${uploadError.message}`);
        return signed.objectKey;
      };

      const beforeObjectKey = before ? await upload(before, "foto sebelum") : "";
      const afterObjectKey = after ? await upload(after, "foto sesudah") : "";

      setProgressText("Menyimpan progres...");
      const saveResponse = await operationWithTimeout(
        fetch(`/api/admin/reports/${reportId}/progress`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            status,
            scheduleAt,
            note,
            beforeObjectKey,
            afterObjectKey,
          }),
        }),
        30000,
        "Penyimpanan progres",
      );
      const saved = (await saveResponse.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };
      if (!saveResponse.ok || !saved.ok) {
        throw new Error(saved.error || "Progres tidak dapat disimpan.");
      }

      setProgressText("");
      router.push(`/admin/laporan/${reportId}`);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Progres tidak dapat disimpan.");
      setProgressText("");
      setPending(false);
    }
  }

  return (
    <form
      onSubmit={submit}
      className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-5 md:p-7"
    >
      <h1 className="text-2xl font-bold">Perbarui progres</h1>
      <p className="mt-1 text-sm text-slate-500">
        Status saat ini: <strong>{REPORT_STATUS_LABELS[currentStatus]}</strong>
      </p>

      <label className="mt-6 block text-sm font-semibold">
        Status berikutnya
        <select
          name="status"
          value={status}
          onChange={(event) => setStatus(event.target.value as ProgressStatus)}
          className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-3"
        >
          {allowedStatuses.map((item) => (
            <option key={item} value={item}>
              {REPORT_STATUS_LABELS[item]}
            </option>
          ))}
        </select>
      </label>

      <label className="mt-4 block text-sm font-semibold">
        Jadwal{requiresSchedule ? " (wajib)" : " (opsional)"}
        <input
          name="scheduleAt"
          type="datetime-local"
          required={requiresSchedule}
          className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-3"
        />
      </label>

      <label className="mt-4 block text-sm font-semibold">
        Catatan
        <textarea
          name="note"
          maxLength={REPORT_LIMITS.noteMax}
          className="mt-2 min-h-28 w-full rounded-lg border border-slate-300 px-3 py-3"
          placeholder="Catatan kegiatan atau kendala"
        />
      </label>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-semibold">
          Foto sebelum{requiresBefore ? " (wajib)" : " (opsional)"}
          <input
            name="beforePhoto"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            required={requiresBefore}
            className="mt-2 block w-full rounded-lg border border-slate-300 p-2 text-sm"
          />
          {hasExistingBeforePhoto && (
            <span className="mt-1 block text-xs font-normal text-emerald-700">
              Foto sebelum sudah tersimpan dari progres sebelumnya. Unggah lagi hanya jika ingin mengganti.
            </span>
          )}
        </label>
        <label className="block text-sm font-semibold">
          Foto sesudah{requiresAfter ? " (wajib)" : " (opsional)"}
          <input
            name="afterPhoto"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            required={requiresAfter}
            className="mt-2 block w-full rounded-lg border border-slate-300 p-2 text-sm"
          />
        </label>
      </div>
      <p className="mt-2 text-xs text-slate-500">Format JPG/PNG/WebP, maksimal 5 MB per foto.</p>

      {error && (
        <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}
      {pending && progressText && (
        <p role="status" className="mt-4 rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-800">
          {progressText}
        </p>
      )}
      <button
        disabled={pending}
        type="submit"
        className="mt-6 w-full rounded-lg bg-blue-700 px-4 py-3 font-semibold text-white disabled:opacity-50"
      >
        {pending ? "Mengunggah dan menyimpan..." : "Simpan progres"}
      </button>
    </form>
  );
}
