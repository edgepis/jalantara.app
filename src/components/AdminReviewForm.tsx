"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { REPORT_LIMITS, SEVERITY_LABELS, type Severity } from "@/lib/report-rules";

type Props = {
  reportId: string;
  initialSeverity: Severity;
};

export default function AdminReviewForm({ reportId, initialSeverity }: Props) {
  const router = useRouter();
  const [severity, setSeverity] = useState<Severity>(initialSeverity);
  const [reason, setReason] = useState("");
  const [pendingDecision, setPendingDecision] = useState<"ACCEPTED" | "REJECTED" | null>(null);
  const [error, setError] = useState("");

  async function submitDecision(decision: "ACCEPTED" | "REJECTED") {
    setError("");
    const trimmedReason = reason.trim();
    if (decision === "REJECTED" && !trimmedReason) {
      setError("Alasan wajib diisi saat menolak laporan.");
      return;
    }
    if (severity !== initialSeverity && !trimmedReason) {
      setError("Alasan wajib diisi saat mengubah tingkat kerusakan.");
      return;
    }

    setPendingDecision(decision);
    try {
      const response = await fetch(`/api/admin/reports/${reportId}/review`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ decision, severity, reason: trimmedReason }),
      });
      const result = (await response.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!response.ok || !result.ok) {
        throw new Error(result.error || "Keputusan laporan tidak dapat disimpan.");
      }
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Keputusan laporan tidak dapat disimpan.");
    } finally {
      setPendingDecision(null);
    }
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void submitDecision("ACCEPTED");
      }}
      className="rounded-2xl border border-slate-200 bg-white p-5"
    >
      <h2 className="font-bold">Keputusan laporan</h2>
      <label className="mt-4 block text-sm font-semibold">
        Tingkat kerusakan
        <select
          name="severity"
          value={severity}
          onChange={(event) => setSeverity(event.target.value as Severity)}
          className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5"
        >
          {(["HEAVY", "MEDIUM", "LIGHT"] as const).map((key) => (
            <option key={key} value={key}>
              {SEVERITY_LABELS[key]}
            </option>
          ))}
        </select>
      </label>
      <label className="mt-4 block text-sm font-semibold">
        Alasan (wajib saat menolak atau mengubah tingkat)
        <textarea
          name="reason"
          value={reason}
          maxLength={REPORT_LIMITS.reasonMax}
          onChange={(event) => setReason(event.target.value)}
          className="mt-2 min-h-20 w-full rounded-lg border border-slate-300 px-3 py-2.5"
          placeholder="Jelaskan alasan penolakan atau perubahan tingkat kerusakan"
        />
      </label>
      {error && (
        <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}
      <div className="mt-5 grid grid-cols-2 gap-3">
        <button
          type="button"
          disabled={pendingDecision !== null}
          onClick={() => void submitDecision("REJECTED")}
          className="rounded-lg border border-red-300 px-3 py-2 text-sm font-semibold text-red-700 disabled:opacity-50"
        >
          {pendingDecision === "REJECTED" ? "Menolak..." : "Tolak"}
        </button>
        <button
          type="submit"
          disabled={pendingDecision !== null}
          className="rounded-lg bg-blue-700 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
        >
          {pendingDecision === "ACCEPTED" ? "Menerima..." : "Terima"}
        </button>
      </div>
    </form>
  );
}
