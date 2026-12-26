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
      className="civic-card"
    >
      <h2 className="m-0 text-base font-bold">Keputusan peninjauan</h2>
      <label className="form-field mt-4">
        <span>Tingkat kerusakan</span>
        <select
          name="severity"
          value={severity}
          onChange={(event) => setSeverity(event.target.value as Severity)}
          className="form-select"
        >
          {(["HEAVY", "MEDIUM", "LIGHT"] as const).map((key) => (
            <option key={key} value={key}>
              {SEVERITY_LABELS[key]}
            </option>
          ))}
        </select>
      </label>
      <label className="form-field mt-4">
        <span>Alasan peninjauan</span>
        <span className="form-help">Wajib diisi saat menolak laporan atau mengubah tingkat kerusakan.</span>
        <textarea
          name="reason"
          value={reason}
          maxLength={REPORT_LIMITS.reasonMax}
          onChange={(event) => setReason(event.target.value)}
          className="form-textarea min-h-[96px]"
          placeholder="Tuliskan alasan penolakan atau penyesuaian tingkat kerusakan…"
        />
      </label>
      {error && (
        <p role="alert" className="alert-error mt-3">
          {error}
        </p>
      )}
      <div className="mt-5 grid grid-cols-2 gap-3">
        <button
          type="button"
          disabled={pendingDecision !== null}
          onClick={() => void submitDecision("REJECTED")}
          className="btn-danger-outline"
        >
          {pendingDecision === "REJECTED" ? "Menolak…" : "Tolak"}
        </button>
        <button
          type="submit"
          disabled={pendingDecision !== null}
          className="btn-primary"
        >
          {pendingDecision === "ACCEPTED" ? "Menerima…" : "Terima"}
        </button>
      </div>
    </form>
  );
}
