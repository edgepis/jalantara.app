"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function AdminDeleteReportButton({ reportId }: { reportId: string }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function handleDelete() {
    setError("");
    setPending(true);
    try {
      const response = await fetch(`/api/admin/reports/${reportId}`, {
        method: "DELETE",
      });
      const result = (await response.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!response.ok || !result.ok) {
        throw new Error(result.error || "Laporan tidak dapat dihapus.");
      }
      router.replace("/admin/laporan");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Laporan tidak dapat dihapus.");
      setPending(false);
    }
  }

  return (
    <div className="civic-card border-[#fca5a5]">
      <h2 className="m-0 text-sm font-bold text-[#991b1b]">Administrasi data</h2>
      <p className="m-0 mt-1.5 text-xs leading-relaxed text-[#475569]">
        Gunakan hanya untuk menghapus data uji atau memenuhi permintaan penghapusan data yang sah.
      </p>
      {error && (
        <p role="alert" className="alert-error mt-3 text-xs">
          {error}
        </p>
      )}
      {!confirming ? (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="btn-danger-outline mt-4 w-full text-xs"
        >
          Hapus laporan dan foto terkait
        </button>
      ) : (
        <div className="mt-4 space-y-2.5">
          <p className="m-0 text-xs font-semibold text-[#991b1b]">
            Tindakan ini permanen dan menghapus seluruh riwayat serta foto dari storage.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={pending}
              onClick={() => setConfirming(false)}
              className="btn-secondary text-xs"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => void handleDelete()}
              className="btn-danger text-xs"
            >
              {pending ? "Menghapus…" : "Ya, hapus"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
