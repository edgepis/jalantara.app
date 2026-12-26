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
    <div className="rounded-2xl border border-red-200 bg-white p-4">
      <p className="text-xs font-bold uppercase tracking-wide text-red-700">Administrasi data</p>
      <p className="mt-1 text-xs text-slate-600">
        Gunakan hanya untuk menghapus data uji atau memenuhi permintaan penghapusan data yang sah.
      </p>
      {error && (
        <p role="alert" className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
          {error}
        </p>
      )}
      {!confirming ? (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="mt-3 w-full rounded-lg border border-red-300 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50"
        >
          Hapus laporan & foto terkait
        </button>
      ) : (
        <div className="mt-3 space-y-2">
          <p className="text-xs font-semibold text-red-800">
            Tindakan ini permanen dan menghapus seluruh riwayat serta foto dari storage.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={pending}
              onClick={() => setConfirming(false)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => void handleDelete()}
              className="rounded-lg bg-red-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
            >
              {pending ? "Menghapus..." : "Ya, hapus"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
