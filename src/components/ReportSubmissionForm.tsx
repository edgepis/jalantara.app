"use client";

import { useState } from "react";
import { createReportAction } from "@/app/actions";
import ReportMapLoader from "@/components/ReportMapLoader";
import { createSupabaseBrowserClient } from "@/lib/supabase";

type Props = {
  regions: Array<{ id: string; name: string }>;
  report?: {
    id: string;
    regionId: string;
    streetReference: string;
    description: string;
    severity: string;
    latitude: number;
    longitude: number;
  };
  action?: (formData: FormData) => Promise<void>;
};

type SignedUpload = {
  bucket: string;
  objectKey: string;
  token: string;
};

export default function ReportSubmissionForm({ regions, report, action = createReportAction }: Props) {
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const form = event.currentTarget;
    const formData = new FormData(form);
    const fileInput = form.querySelector<HTMLInputElement>('input[name="photos"]');
    const files = Array.from(fileInput?.files || []);
    if (files.length < 1 || files.length > 3) {
      setError("Pilih 1 sampai 3 foto untuk laporan.");
      return;
    }

    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setError("Konfigurasi Supabase publik belum tersedia.");
      return;
    }

    setPending(true);
    try {
      const objectKeys: string[] = [];
      for (const file of files) {
        const signedResponse = await fetch("/api/media/upload-url", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ contentType: file.type, size: file.size }),
        });
        const signed = (await signedResponse.json()) as SignedUpload & { error?: string };
        if (!signedResponse.ok) throw new Error(signed.error || "URL unggah foto tidak dapat dibuat.");

        const { error: uploadError } = await supabase.storage
          .from(signed.bucket)
          .uploadToSignedUrl(signed.objectKey, signed.token, file, {
            contentType: file.type,
            upsert: false,
          });
        if (uploadError) throw new Error(`Foto gagal diunggah: ${uploadError.message}`);
        objectKeys.push(signed.objectKey);
      }

      formData.set("mediaObjectKeys", JSON.stringify(objectKeys));
      await action(formData);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Laporan tidak dapat dikirim.");
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="mx-auto max-w-3xl px-5 py-8">
      <div className="mt-7 space-y-5 rounded-2xl border border-slate-200 bg-white p-5 md:p-7">
        <div>
          <label className="text-sm font-semibold">Pin lokasi</label>
          <div className="mt-2">
            <ReportMapLoader initialPosition={report ? [report.latitude, report.longitude] : undefined} />
          </div>
        </div>
        <label className="block text-sm font-semibold">
          Wilayah
          <select name="regionId" defaultValue={report?.regionId || regions[0]?.id || ""} required disabled={regions.length === 0} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-3">
            {regions.length === 0 ? (
              <option value="">Wilayah belum dikonfigurasi</option>
            ) : (
              regions.map((region) => <option key={region.id} value={region.id}>{region.name}</option>)
            )}
          </select>
        </label>
        <label className="block text-sm font-semibold">
          Nama jalan atau patokan
          <input name="streetReference" defaultValue={report?.streetReference} required minLength={3} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-3" placeholder="Contoh: depan Balai Kota" />
        </label>
        <label className="block text-sm font-semibold">
          Deskripsi
          <textarea name="description" defaultValue={report?.description} required minLength={10} className="mt-2 min-h-28 w-full rounded-lg border border-slate-300 px-3 py-3" placeholder="Jelaskan kondisi kerusakan" />
        </label>
        <fieldset>
          <legend className="text-sm font-semibold">Tingkat kerusakan</legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-3">
            {["Ringan", "Sedang", "Berat"].map((level) => (
              <label key={level} className="flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-3 text-sm">
                <input type="radio" name="severity" value={level} defaultChecked={report ? report.severity === (level === "Ringan" ? "LIGHT" : level === "Berat" ? "HEAVY" : "MEDIUM") : level === "Sedang"} required /> {level}
              </label>
            ))}
          </div>
        </fieldset>
        <label className="block text-sm font-semibold">
          Foto (1–3, JPG/PNG/WebP, maks. 5 MB per foto)
          <input name="photos" type="file" accept="image/jpeg,image/png,image/webp" multiple required className="mt-2 block w-full rounded-lg border border-slate-300 p-2 text-sm" />
        </label>
      </div>
      {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      {regions.length === 0 && <p role="alert" className="mt-4 text-sm text-red-700">Admin perlu menyiapkan wilayah sebelum laporan dapat dibuat.</p>}
      <button disabled={pending || regions.length === 0} type="submit" className="mt-5 w-full rounded-lg bg-blue-700 px-4 py-3 font-semibold text-white disabled:opacity-50 sm:w-auto">
        {pending ? "Mengunggah dan mengirim..." : "Kirim laporan"}
      </button>
    </form>
  );
}
