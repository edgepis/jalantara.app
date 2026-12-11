"use client";

import { useState } from "react";
import ReportMapLoader from "@/components/ReportMapLoader";
import { createSupabaseBrowserClient } from "@/lib/supabase";
import { useRouter } from "next/navigation";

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
};

type SignedUpload = {
  bucket: string;
  objectKey: string;
  token: string;
};

function isNextRedirect(error: unknown) {
  return error instanceof Error &&
    ("digest" in error && typeof error.digest === "string" && error.digest.startsWith("NEXT_REDIRECT"));
}

export default function ReportSubmissionForm({ regions, report }: Props) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [uploadProgress, setUploadProgress] = useState("");

  async function uploadWithTimeout<T>(operation: Promise<T>, timeoutMs: number, label: string) {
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
    setUploadProgress("");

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
      for (const [index, file] of files.entries()) {
        setUploadProgress(`Menyiapkan foto ${index + 1} dari ${files.length}...`);
        const signedResponse = await uploadWithTimeout(
          fetch("/api/media/upload-url", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ contentType: file.type, size: file.size }),
          }),
          15000,
          "Penyiapan foto",
        );
        const signed = (await signedResponse.json()) as SignedUpload & { error?: string };
        if (!signedResponse.ok) throw new Error(signed.error || "URL unggah foto tidak dapat dibuat.");

        setUploadProgress(`Mengunggah foto ${index + 1} dari ${files.length}...`);
        const uploadOperation = supabase.storage
          .from(signed.bucket)
          .uploadToSignedUrl(signed.objectKey, signed.token, file, {
            contentType: file.type,
            upsert: false,
          });
        const { error: uploadError } = await uploadWithTimeout(
          uploadOperation,
          45000,
          `Unggah foto ${index + 1}`,
        );
        if (uploadError) throw new Error(`Foto gagal diunggah: ${uploadError.message}`);
        objectKeys.push(signed.objectKey);
      }

      setUploadProgress("Menyimpan laporan...");
      formData.delete("photos");
      const saveResponse = await uploadWithTimeout(
        fetch("/api/reports", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            reportId: report?.id || "",
            regionId: formData.get("regionId"),
            streetReference: formData.get("streetReference"),
            description: formData.get("description"),
            severity: formData.get("severity"),
            latitude: formData.get("latitude"),
            longitude: formData.get("longitude"),
            mediaObjectKeys: objectKeys,
          }),
        }),
        30000,
        "Penyimpanan laporan",
      );
      const saved = (await saveResponse.json()) as { id?: string; error?: string };
      if (!saveResponse.ok || !saved.id) {
        throw new Error(saved.error || "Laporan tidak dapat disimpan.");
      }
      setUploadProgress("");
      router.push(`/akun/laporan/${saved.id}`);
    } catch (caught) {
      if (isNextRedirect(caught)) return;
      setError(caught instanceof Error ? caught.message : "Laporan tidak dapat dikirim.");
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="report-form-layout">
      <div className="report-form-card report-form-location">
        <div className="form-card-heading">
          <span>1</span>
          <div>
            <h2>Lokasi kerusakan</h2>
            <p>Geser pin pada peta atau gunakan lokasi perangkat.</p>
          </div>
        </div>
        <div className="location-map">
            <ReportMapLoader initialPosition={report ? [report.latitude, report.longitude] : undefined} />
        </div>
        <label className="form-field">
          <span>Wilayah</span>
          <select name="regionId" defaultValue={report?.regionId || regions[0]?.id || ""} required disabled={regions.length === 0} className="form-select">
            {regions.length === 0 ? (
              <option value="">Wilayah belum dikonfigurasi</option>
            ) : (
              regions.map((region) => <option key={region.id} value={region.id}>{region.name}</option>)
            )}
          </select>
        </label>
        <label className="form-field">
          <span>Nama jalan atau patokan</span>
          <input name="streetReference" defaultValue={report?.streetReference} required minLength={3} className="form-input" placeholder="Contoh: depan Balai Kota" />
        </label>
      </div>

      <div className="report-form-card report-form-details">
        <div className="form-card-heading">
          <span>2</span>
          <div>
            <h2>Detail laporan</h2>
            <p>Bantu petugas memahami kerusakan dengan jelas.</p>
          </div>
        </div>
        <label className="form-field">
          <span>Deskripsi singkat</span>
          <textarea name="description" defaultValue={report?.description} required minLength={10} className="form-textarea" placeholder="Jelaskan kondisi kerusakan" />
        </label>
        <fieldset className="severity-fieldset">
          <legend>Tingkat kerusakan</legend>
          <div className="severity-options">
            {["Ringan", "Sedang", "Berat"].map((level) => (
              <label key={level}>
                <input type="radio" name="severity" value={level} defaultChecked={report ? report.severity === (level === "Ringan" ? "LIGHT" : level === "Berat" ? "HEAVY" : "MEDIUM") : level === "Sedang"} required /> {level}
              </label>
            ))}
          </div>
        </fieldset>
        <label className="form-field photo-field">
          <span>Foto kerusakan</span>
          <span className="photo-help">1–3 foto, JPG/PNG/WebP, maks. 5 MB per foto</span>
          <input name="photos" type="file" accept="image/jpeg,image/png,image/webp" multiple required />
        </label>
      </div>

      <div className="report-form-actions">
        {error && <p role="alert" className="error-message">{error}</p>}
        {regions.length === 0 && <p role="alert" className="error-message">Admin perlu menyiapkan wilayah sebelum laporan dapat dibuat.</p>}
        {pending && uploadProgress && (
          <p role="status" className="error-message" style={{ background: "#eef3fb", color: "#183a73" }}>
            {uploadProgress}
          </p>
        )}
        <button disabled={pending || regions.length === 0} type="submit" className="primary-action">
          {pending ? "Mengunggah dan mengirim..." : "Kirim laporan"}
        </button>
      </div>
    </form>
  );
}
