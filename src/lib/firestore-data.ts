import "server-only";
import crypto from "node:crypto";
import { Timestamp } from "firebase-admin/firestore";
import { getFirebaseAdmin } from "@/lib/firebase-admin";
import {
  isReportEditableByReporter,
  PUBLIC_REPORT_STATUSES,
  validateProgressInput,
  validateReviewInput,
  type ProgressStatus,
  type ReportStatus,
  type Severity,
} from "@/lib/report-rules";

export type { ProgressStatus, ReportStatus, Severity };

export type Report = {
  id: string;
  reporterId: string;
  regionId: string;
  regionName: string;
  latitude: number;
  longitude: number;
  streetReference: string;
  description: string;
  severity: Severity;
  status: ReportStatus;
  createdAt: string;
  updatedAt: string;
  media?: Array<{ objectKey: string; contentType: string; size: number }>;
  rejectionReason?: string | null;
};

export type StatusHistory = {
  id: string;
  fromStatus: ReportStatus | null;
  toStatus: ReportStatus;
  reason: string | null;
  createdAt: string;
};

export type ProgressUpdate = {
  id: string;
  status: ReportStatus;
  scheduleAt: string | null;
  note: string | null;
  beforeObjectKey: string | null;
  afterObjectKey: string | null;
  createdAt: string;
};

function db() {
  const admin = getFirebaseAdmin();
  if (!admin) throw new Error("Firebase Admin belum dikonfigurasi.");
  return admin.firestore;
}

function iso(value: unknown): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "string") return value;
  return new Date().toISOString();
}

function reportFromDoc(id: string, value: FirebaseFirestore.DocumentData): Report {
  return {
    id,
    reporterId: String(value.reporterId || ""),
    regionId: String(value.regionId || ""),
    regionName: String(value.regionName || ""),
    latitude: Number(value.latitude),
    longitude: Number(value.longitude),
    streetReference: String(value.streetReference || ""),
    description: String(value.description || ""),
    severity: value.severity,
    status: value.status,
    createdAt: iso(value.createdAt),
    updatedAt: iso(value.updatedAt),
    media: Array.isArray(value.media) ? value.media : [],
    rejectionReason: typeof value.rejectionReason === "string" ? value.rejectionReason : null,
  };
}

export async function listRegions() {
  const snapshot = await db().collection("regions").where("isActive", "==", true).get();
  return snapshot.docs
    .map((doc) => ({ id: doc.id, name: String(doc.data().name || "") }))
    .filter((region) => region.name)
    .sort((a, b) => a.name.localeCompare(b.name, "id"));
}

export type PublicReportPoint = {
  id: string;
  status: ReportStatus;
  latitude: number;
  longitude: number;
  region: string;
  streetReference: string;
  severity: Severity | null;
  scheduleAt: string | null;
  updatedAt: string;
  hasAfterPhoto: boolean;
};

export type PublicReportDetail = PublicReportPoint & {
  publishedAt: string;
  afterPhotoUrl: string | null;
  timeline: Array<{
    status: ReportStatus;
    createdAt: string;
  }>;
};

export type AdminReportFilter = {
  status?: string;
  regionId?: string;
  severity?: string;
  query?: string;
  page?: number;
  pageSize?: number;
};

export async function listPublicReports(): Promise<PublicReportPoint[]> {
  const snapshot = await db().collection("public_reports").get();
  return snapshot.docs
    .map((doc) => {
      const value = doc.data();
      const rawStatus = String(value.status || "ACCEPTED") as ReportStatus;
      const rawSeverity =
        value.severity === "LIGHT" || value.severity === "MEDIUM" || value.severity === "HEAVY"
          ? (value.severity as Severity)
          : null;
      return {
        id: doc.id,
        status: rawStatus,
        latitude: Number(value.latitude),
        longitude: Number(value.longitude),
        region: String(value.regionName || ""),
        streetReference: String(value.streetReference || ""),
        severity: rawSeverity,
        scheduleAt: typeof value.scheduleAt === "string" && value.scheduleAt ? value.scheduleAt : null,
        updatedAt: iso(value.updatedAt || value.publishedAt),
        hasAfterPhoto: typeof value.afterObjectKey === "string" && Boolean(value.afterObjectKey),
      };
    })
    .filter(
      (report) =>
        PUBLIC_REPORT_STATUSES.includes(report.status) &&
        Number.isFinite(report.latitude) &&
        Number.isFinite(report.longitude) &&
        report.latitude >= -90 &&
        report.latitude <= 90 &&
        report.longitude >= -180 &&
        report.longitude <= 180,
    );
}

export async function getPublicReport(reportId: string): Promise<PublicReportDetail | null> {
  const firestore = db();
  const publicSnap = await firestore.collection("public_reports").doc(reportId).get();
  if (!publicSnap.exists) return null;

  const value = publicSnap.data()!;
  const status = String(value.status || "") as ReportStatus;
  if (!PUBLIC_REPORT_STATUSES.includes(status)) return null;

  let streetReference = String(value.streetReference || "");
  let severity: Severity | null =
    value.severity === "LIGHT" || value.severity === "MEDIUM" || value.severity === "HEAVY"
      ? (value.severity as Severity)
      : null;
  let scheduleAt =
    typeof value.scheduleAt === "string" && value.scheduleAt ? value.scheduleAt : null;
  let afterObjectKey =
    typeof value.afterObjectKey === "string" && value.afterObjectKey ? value.afterObjectKey : null;

  // Fallback for legacy public_reports docs created before non-PII fields were denormalized
  if (!streetReference || !severity || (status === "COMPLETED" && !afterObjectKey)) {
    const [reportSnap, progressSnap] = await Promise.all([
      firestore.collection("reports").doc(reportId).get(),
      firestore
        .collection("reports")
        .doc(reportId)
        .collection("progress_updates")
        .orderBy("createdAt", "desc")
        .get(),
    ]);
    if (reportSnap.exists) {
      const reportData = reportSnap.data()!;
      if (!streetReference) streetReference = String(reportData.streetReference || "");
      if (
        !severity &&
        (reportData.severity === "LIGHT" ||
          reportData.severity === "MEDIUM" ||
          reportData.severity === "HEAVY")
      ) {
        severity = reportData.severity as Severity;
      }
    }
    for (const doc of progressSnap.docs) {
      const update = doc.data();
      if (!scheduleAt && typeof update.scheduleAt === "string" && update.scheduleAt) {
        scheduleAt = update.scheduleAt;
      }
      if (
        status === "COMPLETED" &&
        !afterObjectKey &&
        typeof update.afterObjectKey === "string" &&
        update.afterObjectKey
      ) {
        afterObjectKey = update.afterObjectKey;
      }
    }
  }

  let afterPhotoUrl: string | null = null;
  if (
    status === "COMPLETED" &&
    afterObjectKey &&
    afterObjectKey.startsWith(`progress/${reportId}/`)
  ) {
    const { getSupabaseAdmin, isSupabaseAdminConfigured } = await import("@/lib/supabase-admin");
    if (isSupabaseAdminConfigured()) {
      const supabase = getSupabaseAdmin();
      if (supabase) {
        const bucket = process.env.SUPABASE_STORAGE_BUCKET || "jalantara-media";
        const { data } = await supabase.storage.from(bucket).createSignedUrl(afterObjectKey, 600);
        afterPhotoUrl = data?.signedUrl || null;
      }
    }
  }

  const history = await getStatusHistory(reportId);
  const timeline = history
    .filter((item) => PUBLIC_REPORT_STATUSES.includes(item.toStatus))
    .map((item) => ({
      status: item.toStatus,
      createdAt: item.createdAt,
    }));

  return {
    id: publicSnap.id,
    status,
    latitude: Number(value.latitude),
    longitude: Number(value.longitude),
    region: String(value.regionName || ""),
    streetReference,
    severity,
    scheduleAt,
    publishedAt: iso(value.publishedAt),
    updatedAt: iso(value.updatedAt || value.publishedAt),
    hasAfterPhoto: Boolean(afterPhotoUrl),
    afterPhotoUrl,
    timeline,
  };
}

export async function listReports() {
  const snapshot = await db().collection("reports").get();
  return snapshot.docs.map((doc) => reportFromDoc(doc.id, doc.data()));
}

export async function listAdminReports(filter: AdminReportFilter = {}) {
  const allReports = (await listReports()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const statusCounts: Record<ReportStatus, number> = {
    SUBMITTED: 0,
    ACCEPTED: 0,
    REJECTED: 0,
    SCHEDULED: 0,
    IN_PROGRESS: 0,
    COMPLETED: 0,
  };
  for (const report of allReports) {
    if (report.status in statusCounts) {
      statusCounts[report.status] += 1;
    }
  }

  const normalizedQuery = (filter.query || "").trim().toLowerCase();
  const filtered = allReports.filter((report) => {
    if (filter.status && filter.status !== "ALL" && report.status !== filter.status) {
      return false;
    }
    if (filter.regionId && filter.regionId !== "ALL" && report.regionId !== filter.regionId) {
      return false;
    }
    if (filter.severity && filter.severity !== "ALL" && report.severity !== filter.severity) {
      return false;
    }
    if (normalizedQuery) {
      const haystack = `${report.id} ${report.streetReference} ${report.description} ${report.regionName}`.toLowerCase();
      if (!haystack.includes(normalizedQuery)) return false;
    }
    return true;
  });

  const pageSize = Math.min(Math.max(filter.pageSize || 20, 1), 100);
  const totalFiltered = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalFiltered / pageSize));
  const currentPage = Math.min(Math.max(filter.page || 1, 1), totalPages);
  const startIndex = (currentPage - 1) * pageSize;

  return {
    items: filtered.slice(startIndex, startIndex + pageSize),
    totalAll: allReports.length,
    totalFiltered,
    page: currentPage,
    pageSize,
    totalPages,
    statusCounts,
  };
}

export async function listReporterReports(reporterId: string) {
  const snapshot = await db().collection("reports").where("reporterId", "==", reporterId).get();
  return snapshot.docs
    .map((doc) => reportFromDoc(doc.id, doc.data()))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getReport(reportId: string) {
  const snapshot = await db().collection("reports").doc(reportId).get();
  return snapshot.exists ? reportFromDoc(snapshot.id, snapshot.data()!) : null;
}

export async function getReporterReport(reportId: string, reporterId: string) {
  const report = await getReport(reportId);
  return report?.reporterId === reporterId ? report : null;
}

export async function getStatusHistory(reportId: string): Promise<StatusHistory[]> {
  const snapshot = await db()
    .collection("reports")
    .doc(reportId)
    .collection("status_history")
    .orderBy("createdAt", "asc")
    .get();
  return snapshot.docs.map((doc) => {
    const value = doc.data();
    return {
      id: doc.id,
      fromStatus: (value.fromStatus as ReportStatus | null) || null,
      toStatus: value.toStatus as ReportStatus,
      reason: typeof value.reason === "string" ? value.reason : null,
      createdAt: iso(value.createdAt),
    };
  });
}

export async function getProgressUpdates(reportId: string): Promise<ProgressUpdate[]> {
  const snapshot = await db()
    .collection("reports")
    .doc(reportId)
    .collection("progress_updates")
    .orderBy("createdAt", "asc")
    .get();
  return snapshot.docs.map((doc) => {
    const value = doc.data();
    return {
      id: doc.id,
      status: value.status as ReportStatus,
      scheduleAt: typeof value.scheduleAt === "string" ? value.scheduleAt : null,
      note: typeof value.note === "string" ? value.note : null,
      beforeObjectKey: typeof value.beforeObjectKey === "string" && value.beforeObjectKey ? value.beforeObjectKey : null,
      afterObjectKey: typeof value.afterObjectKey === "string" && value.afterObjectKey ? value.afterObjectKey : null,
      createdAt: iso(value.createdAt),
    };
  });
}

export async function getPrivateMediaUrls(reportId: string, userId: string, isAdmin: boolean) {
  const report = await getReport(reportId);
  if (!report || (!isAdmin && report.reporterId !== userId)) {
    throw new Error("Akses foto laporan ditolak.");
  }
  const { getSupabaseAdmin, isSupabaseAdminConfigured } = await import("@/lib/supabase-admin");
  if (!isSupabaseAdminConfigured()) {
    return {
      report: [] as string[],
      reportItems: (report.media || []).map((media) => ({ objectKey: media.objectKey, url: null as string | null })),
      progress: [] as Array<{ before: string | null; after: string | null }>,
    };
  }
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return {
      report: [] as string[],
      reportItems: (report.media || []).map((media) => ({ objectKey: media.objectKey, url: null as string | null })),
      progress: [] as Array<{ before: string | null; after: string | null }>,
    };
  }
  const bucket = process.env.SUPABASE_STORAGE_BUCKET || "jalantara-media";
  const signedUrl = async (objectKey: string | null) => {
    if (!objectKey) return null;
    if (
      !isAdmin &&
      !objectKey.startsWith(`reports/${userId}/`) &&
      !objectKey.startsWith(`progress/${reportId}/`)
    ) {
      return null;
    }
    const { data, error } = await supabase.storage.from(bucket).createSignedUrl(objectKey, 600);
    if (error || !data) return null;
    return data.signedUrl;
  };
  const updates = await getProgressUpdates(reportId);
  const reportItems = await Promise.all(
    (report.media || []).map(async (media) => ({
      objectKey: media.objectKey,
      url: await signedUrl(media.objectKey),
    })),
  );
  return {
    report: reportItems.map((item) => item.url).filter((url): url is string => Boolean(url)),
    reportItems,
    progress: await Promise.all(
      updates.map(async (update) => ({
        before: await signedUrl(update.beforeObjectKey),
        after: await signedUrl(update.afterObjectKey),
      })),
    ),
  };
}

export async function createReport(input: {
  reporterId: string;
  regionId: string;
  latitude: number;
  longitude: number;
  streetReference: string;
  description: string;
  severity: Severity;
  media: NonNullable<Report["media"]>;
}) {
  const firestore = db();
  const regionSnapshot = await firestore.collection("regions").doc(input.regionId).get();
  if (!regionSnapshot.exists || regionSnapshot.data()?.isActive === false) {
    throw new Error("Wilayah yang dipilih tidak tersedia.");
  }

  const regionName = String(regionSnapshot.data()?.name || "");
  const id = crypto.randomUUID();
  const now = Timestamp.now();
  const batch = firestore.batch();
  const reportRef = firestore.collection("reports").doc(id);
  batch.set(reportRef, {
    ...input,
    regionName,
    status: "SUBMITTED" satisfies ReportStatus,
    createdAt: now,
    updatedAt: now,
    rejectionReason: null,
  });
  batch.set(reportRef.collection("status_history").doc(), {
    fromStatus: null,
    toStatus: "SUBMITTED",
    actorUserId: input.reporterId,
    reason: null,
    createdAt: now,
  });
  await batch.commit();
  return id;
}

export async function updateReport(input: {
  reportId: string;
  reporterId: string;
  regionId: string;
  latitude: number;
  longitude: number;
  streetReference: string;
  description: string;
  severity: Severity;
  media: NonNullable<Report["media"]>;
}) {
  const firestore = db();
  const reportRef = firestore.collection("reports").doc(input.reportId);
  const regionSnapshot = await firestore.collection("regions").doc(input.regionId).get();
  if (!regionSnapshot.exists || regionSnapshot.data()?.isActive === false) {
    throw new Error("Wilayah yang dipilih tidak tersedia.");
  }

  let removedObjectKeys: string[] = [];

  await firestore.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(reportRef);
    if (!snapshot.exists || snapshot.data()?.reporterId !== input.reporterId) {
      throw new Error("Laporan tidak ditemukan.");
    }
    const previous = snapshot.data()!;
    const previousStatus = String(previous.status) as ReportStatus;
    if (!isReportEditableByReporter(previousStatus)) {
      throw new Error("Laporan hanya dapat diubah sebelum diterima.");
    }

    const previousMedia = Array.isArray(previous.media)
      ? (previous.media as Array<{ objectKey?: unknown }>)
      : [];
    const nextKeySet = new Set(input.media.map((item) => item.objectKey));
    removedObjectKeys = previousMedia
      .map((item) => (typeof item?.objectKey === "string" ? item.objectKey : ""))
      .filter((key) => key && !nextKeySet.has(key));

    const status = "SUBMITTED" satisfies ReportStatus;
    const now = Timestamp.now();
    transaction.update(reportRef, {
      regionId: input.regionId,
      regionName: String(regionSnapshot.data()?.name || ""),
      latitude: input.latitude,
      longitude: input.longitude,
      streetReference: input.streetReference,
      description: input.description,
      severity: input.severity,
      media: input.media,
      status,
      rejectionReason: null,
      updatedAt: now,
    });
    transaction.set(reportRef.collection("status_history").doc(), {
      fromStatus: previousStatus,
      toStatus: status,
      actorUserId: input.reporterId,
      reason: previousStatus === "REJECTED" ? "Laporan diperbaiki dan dikirim ulang." : "Pelapor memperbarui laporan.",
      createdAt: now,
    });
  });

  return { removedObjectKeys };
}

export async function reviewReport(input: {
  reportId: string;
  actorId: string;
  decision: "ACCEPTED" | "REJECTED";
  severity: Severity;
  reason: string;
}) {
  const firestore = db();
  const reportRef = firestore.collection("reports").doc(input.reportId);
  await firestore.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(reportRef);
    if (!snapshot.exists) throw new Error("Laporan tidak ditemukan.");
    const report = snapshot.data()!;
    const previousStatus = report.status as ReportStatus;
    const previousSeverity = report.severity as Severity;
    const validationError = validateReviewInput({
      currentStatus: previousStatus,
      currentSeverity: previousSeverity,
      decision: input.decision,
      severity: input.severity,
      reason: input.reason,
    });
    if (validationError) throw new Error(validationError);

    const trimmedReason = input.reason.trim();
    const now = Timestamp.now();
    const updates: Record<string, unknown> = {
      status: input.decision,
      severity: input.severity,
      updatedAt: now,
      rejectionReason: input.decision === "REJECTED" ? trimmedReason : null,
    };
    transaction.update(reportRef, updates);
    transaction.set(reportRef.collection("status_history").doc(), {
      fromStatus: previousStatus,
      toStatus: input.decision,
      actorUserId: input.actorId,
      reason: trimmedReason || null,
      createdAt: now,
    });

    const publicRef = firestore.collection("public_reports").doc(input.reportId);
    if (input.decision === "ACCEPTED") {
      transaction.set(publicRef, {
        latitude: report.latitude,
        longitude: report.longitude,
        regionName: report.regionName,
        streetReference: String(report.streetReference || ""),
        severity: input.severity,
        status: input.decision,
        scheduleAt: null,
        afterObjectKey: null,
        publishedAt: now,
        updatedAt: now,
      });
    } else {
      transaction.delete(publicRef);
    }
  });
}

export async function addProgress(input: {
  reportId: string;
  actorId: string;
  status: ProgressStatus;
  scheduleAt: string | null;
  note: string;
  beforeObjectKey: string;
  afterObjectKey: string;
}) {
  const firestore = db();
  const reportRef = firestore.collection("reports").doc(input.reportId);
  await firestore.runTransaction(async (transaction) => {
    const publicRef = firestore.collection("public_reports").doc(input.reportId);
    const [snapshot, existingUpdatesSnap, publicSnap] = await Promise.all([
      transaction.get(reportRef),
      transaction.get(reportRef.collection("progress_updates").orderBy("createdAt", "desc")),
      transaction.get(publicRef),
    ]);
    if (!snapshot.exists) throw new Error("Laporan tidak ditemukan.");
    const report = snapshot.data()!;
    const previousStatus = String(report.status) as ReportStatus;

    let existingBeforeObjectKey = "";
    let existingScheduleAt: string | null = null;
    for (const doc of existingUpdatesSnap.docs) {
      const data = doc.data();
      if (!existingBeforeObjectKey && typeof data.beforeObjectKey === "string" && data.beforeObjectKey.trim()) {
        existingBeforeObjectKey = data.beforeObjectKey.trim();
      }
      if (!existingScheduleAt && typeof data.scheduleAt === "string" && data.scheduleAt.trim()) {
        existingScheduleAt = data.scheduleAt.trim();
      }
    }

    const validationError = validateProgressInput({
      currentStatus: previousStatus,
      nextStatus: input.status,
      scheduleAt: input.scheduleAt,
      note: input.note,
      hasExistingBeforePhoto: Boolean(existingBeforeObjectKey),
      beforeObjectKey: input.beforeObjectKey,
      afterObjectKey: input.afterObjectKey,
    });
    if (validationError) throw new Error(validationError);

    const resolvedBeforeObjectKey =
      input.beforeObjectKey || (input.status === "COMPLETED" ? existingBeforeObjectKey : "");
    const resolvedScheduleAt = input.scheduleAt || existingScheduleAt;

    const now = Timestamp.now();
    const updateRef = reportRef.collection("progress_updates").doc();
    transaction.set(updateRef, {
      actorAdminId: input.actorId,
      status: input.status,
      scheduleAt: input.scheduleAt,
      note: input.note.trim() || null,
      beforeObjectKey: resolvedBeforeObjectKey,
      afterObjectKey: input.afterObjectKey,
      createdAt: now,
    });
    transaction.update(reportRef, { status: input.status, updatedAt: now });
    transaction.set(reportRef.collection("status_history").doc(), {
      fromStatus: previousStatus,
      toStatus: input.status,
      actorUserId: input.actorId,
      reason: input.note.trim() || null,
      createdAt: now,
    });

    transaction.set(
      publicRef,
      {
        latitude: report.latitude,
        longitude: report.longitude,
        regionName: report.regionName,
        streetReference: String(report.streetReference || ""),
        severity: report.severity,
        status: input.status,
        scheduleAt: resolvedScheduleAt,
        afterObjectKey: input.status === "COMPLETED" ? input.afterObjectKey || null : null,
        publishedAt: publicSnap.exists ? publicSnap.data()?.publishedAt || now : now,
        updatedAt: now,
      },
      { merge: true },
    );
  });
}

export async function getReportSummary() {
  const [reportSnapshot, regions] = await Promise.all([
    db().collection("reports").select("regionId", "status").get(),
    listRegions(),
  ]);
  const reports = reportSnapshot.docs.map((doc) => {
    const data = doc.data();
    return {
      regionId: String(data.regionId || ""),
      status: String(data.status || "SUBMITTED") as ReportStatus,
    };
  });
  const activeRegionIds = new Set(regions.map((region) => region.id));
  const rows = regions.map((region) => {
    const matching = reports.filter((report) => report.regionId === region.id);
    return {
      region: region.name,
      total: matching.length,
      active: matching.filter((report) => !["COMPLETED", "REJECTED"].includes(report.status)).length,
      complete: matching.filter((report) => report.status === "COMPLETED").length,
      rejected: matching.filter((report) => report.status === "REJECTED").length,
    };
  });

  const unmatched = reports.filter((report) => !activeRegionIds.has(report.regionId));
  if (unmatched.length > 0) {
    rows.push({
      region: "Wilayah lainnya / non-aktif",
      total: unmatched.length,
      active: unmatched.filter((report) => !["COMPLETED", "REJECTED"].includes(report.status)).length,
      complete: unmatched.filter((report) => report.status === "COMPLETED").length,
      rejected: unmatched.filter((report) => report.status === "REJECTED").length,
    });
  }

  return {
    total: reports.length,
    submitted: reports.filter((report) => report.status === "SUBMITTED").length,
    active: reports.filter((report) => !["COMPLETED", "REJECTED"].includes(report.status)).length,
    complete: reports.filter((report) => report.status === "COMPLETED").length,
    rejected: reports.filter((report) => report.status === "REJECTED").length,
    rows,
  };
}

export async function deleteReport(reportId: string): Promise<{
  deleted: boolean;
  mediaObjectKeys: string[];
}> {
  const firestore = db();
  const reportRef = firestore.collection("reports").doc(reportId);
  const reportSnap = await reportRef.get();
  if (!reportSnap.exists) {
    return { deleted: false, mediaObjectKeys: [] };
  }

  const [historySnap, progressSnap] = await Promise.all([
    reportRef.collection("status_history").get(),
    reportRef.collection("progress_updates").get(),
  ]);

  const mediaObjectKeys: string[] = [];
  const reportData = reportSnap.data()!;
  if (Array.isArray(reportData.media)) {
    for (const item of reportData.media as Array<{ objectKey?: unknown }>) {
      if (typeof item?.objectKey === "string" && item.objectKey) {
        mediaObjectKeys.push(item.objectKey);
      }
    }
  }
  for (const doc of progressSnap.docs) {
    const data = doc.data();
    if (typeof data.beforeObjectKey === "string" && data.beforeObjectKey) {
      mediaObjectKeys.push(data.beforeObjectKey);
    }
    if (typeof data.afterObjectKey === "string" && data.afterObjectKey) {
      mediaObjectKeys.push(data.afterObjectKey);
    }
  }

  const refsToDelete = [
    ...historySnap.docs.map((doc) => doc.ref),
    ...progressSnap.docs.map((doc) => doc.ref),
    reportRef,
    firestore.collection("public_reports").doc(reportId),
  ];

  for (let offset = 0; offset < refsToDelete.length; offset += 400) {
    const batch = firestore.batch();
    for (const ref of refsToDelete.slice(offset, offset + 400)) {
      batch.delete(ref);
    }
    await batch.commit();
  }

  return {
    deleted: true,
    mediaObjectKeys: Array.from(new Set(mediaObjectKeys)),
  };
}
