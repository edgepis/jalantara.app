import "server-only";
import crypto from "node:crypto";
import { Timestamp } from "firebase-admin/firestore";
import { getFirebaseAdmin } from "@/lib/firebase-admin";

export type ReportStatus =
  | "SUBMITTED"
  | "ACCEPTED"
  | "REJECTED"
  | "SCHEDULED"
  | "IN_PROGRESS"
  | "COMPLETED";
export type Severity = "LIGHT" | "MEDIUM" | "HEAVY";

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

export async function listPublicReports() {
  const snapshot = await db().collection("public_reports").get();
  return snapshot.docs.map((doc) => {
    const value = doc.data();
    return {
      id: doc.id,
      status: String(value.status),
      latitude: Number(value.latitude),
      longitude: Number(value.longitude),
      region: String(value.regionName || ""),
    };
  }).filter((report) =>
    Number.isFinite(report.latitude) &&
    Number.isFinite(report.longitude) &&
    report.latitude >= -90 &&
    report.latitude <= 90 &&
    report.longitude >= -180 &&
    report.longitude <= 180,
  );
}

export async function listReports() {
  const snapshot = await db().collection("reports").get();
  return snapshot.docs.map((doc) => reportFromDoc(doc.id, doc.data()));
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
  if (!isSupabaseAdminConfigured()) return { report: [] as string[], progress: [] as Array<{ before: string | null; after: string | null }> };
  const supabase = getSupabaseAdmin();
  if (!supabase) return { report: [] as string[], progress: [] as Array<{ before: string | null; after: string | null }> };
  const bucket = process.env.SUPABASE_STORAGE_BUCKET || "jalantara-media";
  const signedUrl = async (objectKey: string | null) => {
    if (!objectKey) return null;
    if (!isAdmin && !objectKey.startsWith(`reports/${userId}/`) && !objectKey.startsWith("progress/")) return null;
    const { data, error } = await supabase.storage.from(bucket).createSignedUrl(objectKey, 600);
    if (error || !data) return null;
    return data.signedUrl;
  };
  const updates = await getProgressUpdates(reportId);
  return {
    report: (await Promise.all(
      (report.media || []).map((media) => signedUrl(media.objectKey)),
    )).filter((url): url is string => Boolean(url)),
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

  await firestore.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(reportRef);
    if (!snapshot.exists || snapshot.data()?.reporterId !== input.reporterId) {
      throw new Error("Laporan tidak ditemukan.");
    }
    const previous = snapshot.data()!;
    if (!["SUBMITTED", "REJECTED"].includes(String(previous.status))) {
      throw new Error("Laporan hanya dapat diubah sebelum diterima.");
    }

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
      fromStatus: previous.status,
      toStatus: status,
      actorUserId: input.reporterId,
      reason: previous.status === "REJECTED" ? "Laporan diperbaiki dan dikirim ulang." : "Pelapor memperbarui laporan.",
      createdAt: now,
    });
  });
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
    if (report.status !== "SUBMITTED" && report.status !== "REJECTED") {
      throw new Error("Laporan sudah tidak dapat ditinjau.");
    }

    const previousStatus = report.status as ReportStatus;
    const now = Timestamp.now();
    const updates: Record<string, unknown> = {
      status: input.decision,
      severity: input.severity,
      updatedAt: now,
      rejectionReason: input.decision === "REJECTED" ? input.reason : null,
    };
    transaction.update(reportRef, updates);
    transaction.set(reportRef.collection("status_history").doc(), {
      fromStatus: previousStatus,
      toStatus: input.decision,
      actorUserId: input.actorId,
      reason: input.reason || null,
      createdAt: now,
    });

    const publicRef = firestore.collection("public_reports").doc(input.reportId);
    if (input.decision === "ACCEPTED") {
      transaction.set(publicRef, {
        latitude: report.latitude,
        longitude: report.longitude,
        regionName: report.regionName,
        status: input.decision,
        publishedAt: now,
      });
    } else {
      transaction.delete(publicRef);
    }
  });
}

export async function addProgress(input: {
  reportId: string;
  actorId: string;
  status: "SCHEDULED" | "IN_PROGRESS" | "COMPLETED";
  scheduleAt: string | null;
  note: string;
  beforeObjectKey: string;
  afterObjectKey: string;
}) {
  const firestore = db();
  const reportRef = firestore.collection("reports").doc(input.reportId);
  await firestore.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(reportRef);
    if (!snapshot.exists) throw new Error("Laporan tidak ditemukan.");
    const report = snapshot.data()!;
    if (!["ACCEPTED", "SCHEDULED", "IN_PROGRESS"].includes(String(report.status))) {
      throw new Error("Laporan belum diterima atau sudah selesai.");
    }
    if (input.status === "SCHEDULED" && !input.scheduleAt) {
      throw new Error("Tanggal jadwal wajib untuk status Dijadwalkan.");
    }

    const previousStatus = report.status as ReportStatus;
    const now = Timestamp.now();
    const updateRef = reportRef.collection("progress_updates").doc();
    transaction.set(updateRef, {
      actorAdminId: input.actorId,
      status: input.status,
      scheduleAt: input.scheduleAt,
      note: input.note || null,
      beforeObjectKey: input.beforeObjectKey,
      afterObjectKey: input.afterObjectKey,
      createdAt: now,
    });
    transaction.update(reportRef, { status: input.status, updatedAt: now });
    transaction.set(reportRef.collection("status_history").doc(), {
      fromStatus: previousStatus,
      toStatus: input.status,
      actorUserId: input.actorId,
      reason: input.note || null,
      createdAt: now,
    });

    const publicRef = firestore.collection("public_reports").doc(input.reportId);
    transaction.set(publicRef, {
      latitude: report.latitude,
      longitude: report.longitude,
      regionName: report.regionName,
      status: input.status,
      publishedAt: now,
    });
  });
}

export async function getReportSummary() {
  const [reports, regions] = await Promise.all([listReports(), listRegions()]);
  const rows = regions.map((region) => {
    const matching = reports.filter((report) => report.regionId === region.id);
    return {
      region: region.name,
      total: matching.length,
      active: matching.filter((report) => !["COMPLETED", "REJECTED"].includes(report.status)).length,
      complete: matching.filter((report) => report.status === "COMPLETED").length,
    };
  });
  return {
    total: reports.length,
    active: reports.filter((report) => !["COMPLETED", "REJECTED"].includes(report.status)).length,
    complete: reports.filter((report) => report.status === "COMPLETED").length,
    rows,
  };
}
