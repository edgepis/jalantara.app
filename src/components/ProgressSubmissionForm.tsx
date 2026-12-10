"use client";

import { useState } from "react";
import { progressAction } from "@/app/actions";
import { createSupabaseBrowserClient } from "@/lib/supabase";

type Props = { reportId: string };
type SignedUpload = { bucket: string; objectKey: string; token: string };

function isNextRedirect(error: unknown) {
  return error instanceof Error &&
    ("digest" in error && typeof error.digest === "string" && error.digest.startsWith("NEXT_REDIRECT"));
}

export default function ProgressSubmissionForm({ reportId }: Props) {
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState("Dijadwalkan");

  async function operationWithTimeout<T>(operation: Promise<T>, timeoutMs: number, label: string) {
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timeoutId = setTimeout(() => reject(new Error(`${label} melewati batas waktu. Periksa koneksi, lalu coba lagi.`)), timeoutMs);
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
    const form = event.currentTarget;
    const formData = new FormData(form);
    const before = form.querySelector<HTMLInputElement>('input[name="beforePhoto"]')?.files?.[0];
    const after = form.querySelector<HTMLInputElement>('input[name="afterPhoto"]')?.files?.[0];
    if ((status !== "Dijadwalkan" && !before) || (status === "Selesai" && !after)) {
      setError(status === "Selesai" ? "Foto sebelum dan sesudah wajib untuk menandai selesai." : "Foto sebelum wajib saat perbaikan dimulai.");
      return;
    }
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setError("Konfigurasi Supabase publik belum tersedia.");
      return;
    }

    setPending(true);
    try {
      const upload = async (file: File) => {
        const response = await operationWithTimeout(
          fetch("/api/media/upload-url", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ contentType: file.type, size: file.size, context: "progress", reportId }),
          }),
          15000,
          "Penyiapan foto",
        );
        const signed = (await response.json()) as SignedUpload & { error?: string };
        if (!response.ok) throw new Error(signed.error || "URL unggah foto tidak dapat dibuat.");
        const uploadOperation = supabase.storage
          .from(signed.bucket)
          .uploadToSignedUrl(signed.objectKey, signed.token, file, { contentType: file.type, upsert: false });
        const { error: uploadError } = await operationWithTimeout(uploadOperation, 45000, "Unggah foto");
        if (uploadError) throw new Error(`Foto gagal diunggah: ${uploadError.message}`);
        return signed.objectKey;
      };

      if (before) formData.set("beforeObjectKey", await upload(before));
      if (after) formData.set("afterObjectKey", await upload(after));
      formData.delete("beforePhoto");
      formData.delete("afterPhoto");
      await progressAction(formData);
    } catch (caught) {
      if (isNextRedirect(caught)) return;
      setError(caught instanceof Error ? caught.message : "Progres tidak dapat disimpan.");
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-5 md:p-7">
      <input type="hidden" name="reportId" value={reportId} />
      <h1 className="text-2xl font-bold">Perbarui progres</h1>
      <label className="mt-6 block text-sm font-semibold">Status
        <select name="status" value={status} onChange={(event) => setStatus(event.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-3">
          <option>Dijadwalkan</option>
          <option>Dalam Perbaikan</option>
          <option>Selesai</option>
        </select>
      </label>
      <label className="mt-4 block text-sm font-semibold">Jadwal
        <input name="scheduleAt" type="datetime-local" className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-3" />
      </label>
      <label className="mt-4 block text-sm font-semibold">Catatan
        <textarea name="note" className="mt-2 min-h-28 w-full rounded-lg border border-slate-300 px-3 py-3" placeholder="Catatan kegiatan atau kendala" />
      </label>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-semibold">Foto sebelum{status !== "Dijadwalkan" ? " (wajib)" : " (opsional)"}
          <input name="beforePhoto" type="file" accept="image/jpeg,image/png,image/webp" required={status !== "Dijadwalkan"} className="mt-2 block w-full rounded-lg border border-slate-300 p-2 text-sm" />
        </label>
        <label className="block text-sm font-semibold">Foto sesudah{status === "Selesai" ? " (wajib)" : " (opsional)"}
          <input name="afterPhoto" type="file" accept="image/jpeg,image/png,image/webp" required={status === "Selesai"} className="mt-2 block w-full rounded-lg border border-slate-300 p-2 text-sm" />
        </label>
      </div>
      <p className="mt-2 text-xs text-slate-500">Format JPG/PNG/WebP, maksimal 5 MB per foto.</p>
      {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <button disabled={pending} type="submit" className="mt-6 w-full rounded-lg bg-blue-700 px-4 py-3 font-semibold text-white disabled:opacity-50">
        {pending ? "Mengunggah dan menyimpan..." : "Simpan progres"}
      </button>
    </form>
  );
}
