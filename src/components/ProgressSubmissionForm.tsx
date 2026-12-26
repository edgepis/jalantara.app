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
import { StatusBadge } from "@/components/StatusBadge";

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
        setProgressText(`Memproses ${label}…`);
        const file = await prepareImageForUpload(rawFile);

        setProgressText(`Menyiapkan ${label}…`);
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

        setProgressText(`Mengunggah ${label}…`);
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

      setProgressText("Menyimpan progres…");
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
    <form onSubmit={submit} className="civic-card">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="page-title m-0">Perbarui progres perbaikan</h1>
        <StatusBadge status={currentStatus} />
      </div>
      <p className="page-subtitle">
        Catat tahapan pekerjaan lapangan dan unggah bukti foto yang diperlukan.
      </p>

      <label className="form-field mt-6">
        <span>Status berikutnya</span>
        <select
          name="status"
          value={status}
          onChange={(event) => setStatus(event.target.value as ProgressStatus)}
          className="form-select"
        >
          {allowedStatuses.map((item) => (
            <option key={item} value={item}>
              {REPORT_STATUS_LABELS[item]}
            </option>
          ))}
        </select>
      </label>

      <label className="form-field mt-4">
        <span>Jadwal perbaikan{requiresSchedule ? " (wajib)" : " (opsional)"}</span>
        <input
          name="scheduleAt"
          type="datetime-local"
          required={requiresSchedule}
          className="form-input"
        />
      </label>

      <label className="form-field mt-4">
        <span>Catatan kegiatan</span>
        <textarea
          name="note"
          maxLength={REPORT_LIMITS.noteMax}
          className="form-textarea"
          placeholder="Contoh: Tim aspal mulai penambalan lubang sisi kiri…"
        />
      </label>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <label className="form-field">
          <span>Foto sebelum{requiresBefore ? " (wajib)" : " (opsional)"}</span>
          <input
            name="beforePhoto"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            required={requiresBefore}
            className="photo-input-control"
          />
          {hasExistingBeforePhoto && (
            <span className="form-help text-[#065f46]">
              Foto sebelum sudah tersimpan dari progres sebelumnya. Unggah lagi hanya jika ingin
              mengganti.
            </span>
          )}
        </label>
        <label className="form-field">
          <span>Foto sesudah{requiresAfter ? " (wajib)" : " (opsional)"}</span>
          <input
            name="afterPhoto"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            required={requiresAfter}
            className="photo-input-control"
          />
        </label>
      </div>
      <p className="form-help mt-2">
        Format JPG, PNG, atau WebP, maks. 5 MB per foto. Foto besar dikompres otomatis.
      </p>

      {error && (
        <p role="alert" className="alert-error mt-4">
          {error}
        </p>
      )}
      {pending && progressText && (
        <p role="status" aria-live="polite" className="alert-info mt-4">
          {progressText}
        </p>
      )}
      <button disabled={pending} type="submit" className="btn-primary mt-6 w-full">
        {pending ? "Mengunggah dan menyimpan…" : "Simpan progres perbaikan"}
      </button>
    </form>
  );
}
