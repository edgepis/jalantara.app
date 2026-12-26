import {
  REPORT_STATUS_LABELS,
  SEVERITY_LABELS,
  type ReportStatus,
  type Severity,
} from "@/lib/report-rules";

export const STATUS_PIN_COLORS: Record<ReportStatus, string> = {
  SUBMITTED: "#475569",
  ACCEPTED: "#1D4ED8",
  SCHEDULED: "#0F768E",
  IN_PROGRESS: "#6D28D9",
  COMPLETED: "#047857",
  REJECTED: "#B91C1C",
};

const STATUS_CLASS: Record<ReportStatus, string> = {
  SUBMITTED: "status-badge status-submitted",
  ACCEPTED: "status-badge status-accepted",
  SCHEDULED: "status-badge status-scheduled",
  IN_PROGRESS: "status-badge status-in-progress",
  COMPLETED: "status-badge status-completed",
  REJECTED: "status-badge status-rejected",
};

const SEVERITY_CLASS: Record<Severity, string> = {
  LIGHT: "severity-badge severity-light",
  MEDIUM: "severity-badge severity-medium",
  HEAVY: "severity-badge severity-heavy",
};

export function StatusBadge({ status }: { status: ReportStatus }) {
  return (
    <span className={STATUS_CLASS[status] || "status-badge status-submitted"}>
      <span className="status-dot" aria-hidden="true" />
      <span>{REPORT_STATUS_LABELS[status] || status}</span>
    </span>
  );
}

export function SeverityBadge({ severity }: { severity: Severity }) {
  return (
    <span className={SEVERITY_CLASS[severity] || "severity-badge severity-medium"}>
      {SEVERITY_LABELS[severity] || severity}
    </span>
  );
}
