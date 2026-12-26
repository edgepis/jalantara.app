"use client";

import { useState } from "react";
import ReportMapLoader from "@/components/ReportMapLoader";
import { createSupabaseBrowserClient } from "@/lib/supabase";
import { prepareImageForUpload } from "@/lib/client-image";
import { MAX_REPORT_IMAGES, REPORT_LIMITS } from "@/lib/report-rules";
import { useRouter } from "next/navigation";

export type ExistingMediaItem = {
  objectKey: string;
  url: string | null;
};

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
  existingMedia?: ExistingMediaItem[];
};

type SignedUpload = {
  bucket: string;
  objectKey: string;
  token: string;
};

export default function ReportSubmissionForm({ regions, report, existingMedia = [] }: Props) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [uploadProgress, setUploadProgress] = useState("");
  const [keptMedia, setKeptMedia] = useState<ExistingMediaItem[]>(existingMedia);

  const remainingSlots = Math.max(0, MAX_REPORT_IMAGES - keptMedia.length);

  async function uploadWithTimeout<T>(operation: Promise<T>, timeoutMs: number, label: string) {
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

  function removeExistingPhoto(objectKey: string) {
    setKeptMedia((current) => current.filter((item) => item.objectKey !== objectKey));
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setUploadProgress("");

    const form = event.currentTarget;
    const formData = new FormData(form);
    const fileInput = form.querySelector<HTMLInputElement>('input[name="photos"]');
    const files = Array.from(fileInput?.files || []);
    const totalCount = keptMedia.length + files.length;

    if (totalCount < 1 || totalCount > MAX_REPORT_IMAGES) {
      setError(`Total foto laporan harus 1 sampai ${MAX_REPORT_IMAGES} foto (saat ini ${totalCount}).`);
      return;
    }

    const supabase = files.length > 0 ? createSupabaseBrowserClient() : null;
    if (files.length > 0 && !supabase) {
      setError("Konfigurasi Supabase publik belum tersedia.");
      return;
    }

    setPending(true);
    try {
      const uploadedKeys: string[] = [];
      for (const [index, rawFile] of files.entries()) {
        setUploadProgress(`Memproses foto ${index + 1} dari ${files.length}…`);
        const file = await prepareImageForUpload(rawFile);

        setUploadProgress(`Menyiapkan foto ${index + 1} dari ${files.length}…`);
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

        setUploadProgress(`Mengunggah foto ${index + 1} dari ${files.length}…`);
        const uploadOperation = supabase!.storage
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
        uploadedKeys.push(signed.objectKey);
      }

      setUploadProgress("Menyimpan laporan…");
      const mediaObjectKeys = [...keptMedia.map((item) => item.objectKey), ...uploadedKeys];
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
            mediaObjectKeys,
          }),
        }),
        30000,
        "Penyimpanan laporan",
      );
      const saved = (await saveResponse.json().catch(() => ({}))) as { id?: string; error?: string };
      if (!saveResponse.ok || !saved.id) {
        throw new Error(saved.error || "Laporan tidak dapat disimpan.");
      }
      setUploadProgress("");
      router.push(`/akun/laporan/${saved.id}`);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Laporan tidak dapat dikirim.");
      setUploadProgress("");
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="report-form-layout">
      <section className="civic-card">
        <div className="form-step-head">
          <span className="form-step-num mono-data">1</span>
          <div>
            <h2>Lokasi kerusakan</h2>
            <p>Klik atau geser pin di peta, atau pakai lokasi GPS perangkat Anda.</p>
          </div>
        </div>
        <div className="location-map">
          <ReportMapLoader initialPosition={report ? [report.latitude, report.longitude] : undefined} />
        </div>
        <label className="form-field">
          <span>Wilayah</span>
          <select
            name="regionId"
            defaultValue={report?.regionId || regions[0]?.id || ""}
            required
            disabled={regions.length === 0}
            className="form-select"
          >
            {regions.length === 0 ? (
              <option value="">Wilayah belum dikonfigurasi</option>
            ) : (
              regions.map((region) => (
                <option key={region.id} value={region.id}>
                  {region.name}
                </option>
              ))
            )}
          </select>
        </label>
        <label className="form-field">
          <span>Nama jalan atau patokan</span>
          <input
            name="streetReference"
            type="text"
            autoComplete="off"
            defaultValue={report?.streetReference}
            required
            minLength={REPORT_LIMITS.streetReferenceMin}
            maxLength={REPORT_LIMITS.streetReferenceMax}
            className="form-input"
            placeholder="Contoh: Jalan A. Yani KM 34 depan Balai Kota…"
          />
        </label>
      </section>

      <section className="civic-card">
        <div className="form-step-head">
          <span className="form-step-num mono-data">2</span>
          <div>
            <h2>Detail dan bukti foto</h2>
            <p>Jelaskan kondisi jalan agar petugas dapat menilai prioritas penanganan.</p>
          </div>
        </div>
        <label className="form-field">
          <span>Deskripsi singkat</span>
          <textarea
            name="description"
            autoComplete="off"
            defaultValue={report?.description}
            required
            minLength={REPORT_LIMITS.descriptionMin}
            maxLength={REPORT_LIMITS.descriptionMax}
            className="form-textarea"
            placeholder="Contoh: Lubang sedalam 15 cm di jalur kiri arah Banjarbaru…"
          />
        </label>
        <fieldset className="severity-fieldset">
          <legend>Tingkat kerusakan</legend>
          <div className="severity-options">
            {["Ringan", "Sedang", "Berat"].map((level) => (
              <label key={level}>
                <input
                  type="radio"
                  name="severity"
                  value={level}
                  defaultChecked={
                    report
                      ? report.severity ===
                        (level === "Ringan" ? "LIGHT" : level === "Berat" ? "HEAVY" : "MEDIUM")
                      : level === "Sedang"
                  }
                  required
                />
                <span>{level}</span>
              </label>
            ))}
          </div>
        </fieldset>

        {keptMedia.length > 0 && (
          <div className="form-field mt-5">
            <span>
              Foto tersimpan ({keptMedia.length}/{MAX_REPORT_IMAGES})
            </span>
            <div className="flex flex-wrap gap-2">
              {keptMedia.map((item, index) => (
                <div
                  key={item.objectKey}
                  className="flex items-center gap-2 rounded-md border border-[#d6d3c8] bg-[#f5f4ef] px-3 py-1.5 text-sm font-semibold"
                >
                  {item.url ? (
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[#144587] underline"
                    >
                      Foto tersimpan {index + 1}
                    </a>
                  ) : (
                    <span>Foto tersimpan {index + 1}</span>
                  )}
                  <button
                    type="button"
                    onClick={() => removeExistingPhoto(item.objectKey)}
                    className="btn-danger-outline min-h-[36px] px-2.5 py-1 text-xs"
                  >
                    Hapus
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        <label className="form-field mt-5">
          <span>{report ? "Tambah atau ganti foto kerusakan" : "Foto kerusakan"}</span>
          <span className="form-help">
            {report
              ? remainingSlots > 0
                ? `Bisa menambah hingga ${remainingSlots} foto baru (JPG, PNG, WebP, maks. 5 MB). Kosongkan jika tetap memakai foto tersimpan.`
                : "Batas 3 foto tercapai. Hapus salah satu foto tersimpan jika ingin mengunggah foto baru."
              : "1 sampai 3 foto (JPG, PNG, WebP, maks. 5 MB per foto). Foto besar dikompres otomatis."}
          </span>
          <input
            name="photos"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            required={keptMedia.length === 0}
            disabled={remainingSlots === 0}
            className="photo-input-control"
          />
        </label>
      </section>

      <div className="report-form-actions">
        {error && (
          <p role="alert" className="alert-error m-0 mr-auto">
            {error}
          </p>
        )}
        {regions.length === 0 && (
          <p role="alert" className="alert-error m-0 mr-auto">
            Admin perlu menyiapkan wilayah aktif sebelum laporan dapat dibuat.
          </p>
        )}
        {pending && uploadProgress && (
          <p role="status" aria-live="polite" className="alert-info m-0 mr-auto">
            {uploadProgress}
          </p>
        )}
        <button disabled={pending || regions.length === 0} type="submit" className="btn-primary">
          {pending ? "Mengunggah dan mengirim…" : report ? "Simpan perubahan" : "Kirim laporan"}
        </button>
      </div>
    </form>
  );
}
