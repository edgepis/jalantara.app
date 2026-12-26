export type ReportStatus =
  | "SUBMITTED"
  | "ACCEPTED"
  | "REJECTED"
  | "SCHEDULED"
  | "IN_PROGRESS"
  | "COMPLETED";

export type ProgressStatus = "SCHEDULED" | "IN_PROGRESS" | "COMPLETED";
export type Severity = "LIGHT" | "MEDIUM" | "HEAVY";

export const REPORT_STATUS_LABELS: Record<ReportStatus, string> = {
  SUBMITTED: "Masuk",
  ACCEPTED: "Diterima",
  REJECTED: "Ditolak",
  SCHEDULED: "Dijadwalkan",
  IN_PROGRESS: "Dalam Perbaikan",
  COMPLETED: "Selesai",
};

export const SEVERITY_LABELS: Record<Severity, string> = {
  LIGHT: "Ringan",
  MEDIUM: "Sedang",
  HEAVY: "Berat",
};

export const PUBLIC_REPORT_STATUSES: ReportStatus[] = [
  "ACCEPTED",
  "SCHEDULED",
  "IN_PROGRESS",
  "COMPLETED",
];

export const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;
export const MAX_REPORT_IMAGES = 3;

export const REPORT_LIMITS = {
  streetReferenceMin: 3,
  streetReferenceMax: 200,
  descriptionMin: 10,
  descriptionMax: 2000,
  reasonMax: 1000,
  noteMax: 1000,
} as const;

export function normalizeSeverity(value: string): Severity | null {
  const trimmed = value.trim();
  if (trimmed === "LIGHT" || trimmed === "Ringan") return "LIGHT";
  if (trimmed === "MEDIUM" || trimmed === "Sedang") return "MEDIUM";
  if (trimmed === "HEAVY" || trimmed === "Berat") return "HEAVY";
  return null;
}

export function normalizeProgressStatus(value: string): ProgressStatus | null {
  const trimmed = value.trim();
  if (trimmed === "SCHEDULED" || trimmed === "Dijadwalkan") return "SCHEDULED";
  if (trimmed === "IN_PROGRESS" || trimmed === "Dalam Perbaikan") return "IN_PROGRESS";
  if (trimmed === "COMPLETED" || trimmed === "Selesai") return "COMPLETED";
  return null;
}

export function validateReportFields(input: {
  regionId: string;
  streetReference: string;
  description: string;
  severity: Severity | null;
  latitude: number;
  longitude: number;
}): string | null {
  const regionId = input.regionId.trim();
  const streetReference = input.streetReference.trim();
  const description = input.description.trim();

  if (!regionId) return "Wilayah wajib dipilih.";
  if (streetReference.length < REPORT_LIMITS.streetReferenceMin) {
    return `Nama jalan atau patokan minimal ${REPORT_LIMITS.streetReferenceMin} karakter.`;
  }
  if (streetReference.length > REPORT_LIMITS.streetReferenceMax) {
    return `Nama jalan atau patokan maksimal ${REPORT_LIMITS.streetReferenceMax} karakter.`;
  }
  if (description.length < REPORT_LIMITS.descriptionMin) {
    return `Deskripsi kerusakan minimal ${REPORT_LIMITS.descriptionMin} karakter.`;
  }
  if (description.length > REPORT_LIMITS.descriptionMax) {
    return `Deskripsi kerusakan maksimal ${REPORT_LIMITS.descriptionMax} karakter.`;
  }
  if (!input.severity) return "Tingkat kerusakan wajib dipilih.";
  if (
    !Number.isFinite(input.latitude) ||
    input.latitude < -90 ||
    input.latitude > 90 ||
    !Number.isFinite(input.longitude) ||
    input.longitude < -180 ||
    input.longitude > 180
  ) {
    return "Koordinat lokasi tidak valid.";
  }
  if (input.latitude === 0 && input.longitude === 0) {
    return "Silakan tentukan titik lokasi kerusakan pada peta.";
  }
  return null;
}

export function getAllowedNextProgressStatuses(currentStatus: ReportStatus): ProgressStatus[] {
  switch (currentStatus) {
    case "ACCEPTED":
    case "SCHEDULED":
      return ["SCHEDULED", "IN_PROGRESS", "COMPLETED"];
    case "IN_PROGRESS":
      return ["IN_PROGRESS", "COMPLETED"];
    default:
      return [];
  }
}

export function getDefaultNextProgressStatus(currentStatus: ReportStatus): ProgressStatus {
  switch (currentStatus) {
    case "SCHEDULED":
      return "IN_PROGRESS";
    case "IN_PROGRESS":
      return "COMPLETED";
    default:
      return "SCHEDULED";
  }
}

export function isReportEditableByReporter(status: ReportStatus): boolean {
  return status === "SUBMITTED" || status === "REJECTED";
}

export function isReportReviewableByAdmin(status: ReportStatus): boolean {
  return status === "SUBMITTED" || status === "REJECTED";
}

export function validateReviewInput(input: {
  currentStatus: ReportStatus;
  currentSeverity: Severity;
  decision: "ACCEPTED" | "REJECTED";
  severity: Severity;
  reason: string;
}): string | null {
  if (!isReportReviewableByAdmin(input.currentStatus)) {
    return "Laporan sudah tidak dapat ditinjau.";
  }
  const trimmedReason = input.reason.trim();
  if (trimmedReason.length > REPORT_LIMITS.reasonMax) {
    return `Alasan maksimal ${REPORT_LIMITS.reasonMax} karakter.`;
  }
  if (input.decision === "REJECTED" && !trimmedReason) {
    return "Alasan wajib diisi saat menolak laporan.";
  }
  if (input.currentSeverity !== input.severity && !trimmedReason) {
    return "Alasan wajib diisi saat mengubah tingkat kerusakan.";
  }
  return null;
}

export function validateProgressInput(input: {
  currentStatus: ReportStatus;
  nextStatus: ProgressStatus;
  scheduleAt: string | null;
  note?: string;
  hasExistingBeforePhoto: boolean;
  beforeObjectKey: string;
  afterObjectKey: string;
}): string | null {
  const allowed = getAllowedNextProgressStatuses(input.currentStatus);
  if (allowed.length === 0) {
    return "Laporan belum diterima atau sudah selesai.";
  }
  if (!allowed.includes(input.nextStatus)) {
    return `Status tidak dapat diubah dari ${REPORT_STATUS_LABELS[input.currentStatus]} ke ${REPORT_STATUS_LABELS[input.nextStatus]}.`;
  }
  if (input.note && input.note.trim().length > REPORT_LIMITS.noteMax) {
    return `Catatan progres maksimal ${REPORT_LIMITS.noteMax} karakter.`;
  }
  if (input.nextStatus === "SCHEDULED" && !input.scheduleAt) {
    return "Tanggal jadwal wajib diisi untuk status Dijadwalkan.";
  }
  if (input.scheduleAt && Number.isNaN(Date.parse(input.scheduleAt))) {
    return "Format tanggal jadwal tidak valid.";
  }

  const hasBefore = Boolean(input.beforeObjectKey) || input.hasExistingBeforePhoto;
  if (input.nextStatus === "IN_PROGRESS" && !hasBefore) {
    return "Foto sebelum wajib diunggah saat perbaikan dimulai.";
  }
  if (input.nextStatus === "COMPLETED") {
    if (!input.afterObjectKey) {
      return "Foto sesudah wajib diunggah untuk menandai laporan selesai.";
    }
    if (!hasBefore) {
      return "Foto sebelum wajib ada (unggah sekarang atau pada progres Dalam Perbaikan sebelumnya) sebelum menandai selesai.";
    }
  }
  return null;
}
