"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { clearSession, getSession } from "@/lib/auth";
import {
  addProgress,
  createReport,
  getReport,
  getReporterReport,
  reviewReport,
  updateReport,
  type Severity,
} from "@/lib/firestore-data";
import { getSupabaseAdmin, isSupabaseAdminConfigured } from "@/lib/supabase-admin";

function formString(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function severityValue(value: string): Severity | null {
  if (value === "Ringan" || value === "LIGHT") return "LIGHT";
  if (value === "Sedang" || value === "MEDIUM") return "MEDIUM";
  if (value === "Berat" || value === "HEAVY") return "HEAVY";
  return null;
}

type ValidReportFields = {
  streetReference: string;
  description: string;
  regionId: string;
  severity: Severity;
  latitude: number;
  longitude: number;
};

async function verifyReportMedia(formData: FormData, reporterId: string) {
  const mediaRaw = formString(formData, "mediaObjectKeys");
  if (!mediaRaw) redirect("/laporan/baru?error=invalid-media");
  let objectKeys: unknown;
  try {
    objectKeys = JSON.parse(mediaRaw);
  } catch {
    redirect("/laporan/baru?error=invalid-media");
  }
  if (!Array.isArray(objectKeys) || objectKeys.length < 1 || objectKeys.length > 3) {
    redirect("/laporan/baru?error=invalid-media");
  }
  if (!isSupabaseAdminConfigured()) redirect("/laporan/baru?error=storage-unavailable");
  const supabase = getSupabaseAdmin();
  if (!supabase) redirect("/laporan/baru?error=storage-unavailable");

  const bucket = process.env.SUPABASE_STORAGE_BUCKET || "jalantara-media";
  const media: Array<{ objectKey: string; contentType: string; size: number }> = [];
  for (const value of objectKeys) {
    if (typeof value !== "string" || !value.startsWith(`reports/${reporterId}/`)) {
      redirect("/laporan/baru?error=invalid-media");
    }
    const { data, error } = await supabase.storage.from(bucket).info(value);
    const contentType = data?.metadata?.mimetype;
    const size = Number(data?.metadata?.size || 0);
    if (
      error ||
      !data ||
      !contentType ||
      !["image/jpeg", "image/png", "image/webp"].includes(contentType) ||
      !Number.isFinite(size) ||
      size <= 0 ||
      size > 5 * 1024 * 1024
    ) {
      redirect("/laporan/baru?error=invalid-media");
    }
    media.push({ objectKey: value, contentType, size });
  }
  return media;
}

function validReportFields(formData: FormData): ValidReportFields | null {
  const latitude = Number(formData.get("latitude"));
  const longitude = Number(formData.get("longitude"));
  const fields = {
    streetReference: formString(formData, "streetReference"),
    description: formString(formData, "description"),
    regionId: formString(formData, "regionId"),
    severity: severityValue(formString(formData, "severity")),
    latitude,
    longitude,
  };
  if (
    fields.streetReference.length < 3 ||
    fields.description.length < 10 ||
    !fields.regionId ||
    !fields.severity ||
    !Number.isFinite(latitude) ||
    latitude < -90 ||
    latitude > 90 ||
    !Number.isFinite(longitude) ||
    longitude < -180 ||
    longitude > 180
  ) {
    return null;
  }
  return {
    ...fields,
    severity: fields.severity,
  };
}

export async function logoutAction() {
  await clearSession();
  redirect("/");
}

export async function createReportAction(formData: FormData) {
  const session = await getSession();
  if (!session || session.role !== "REPORTER") redirect("/403");
  const fields = validReportFields(formData);
  if (!fields) redirect("/laporan/baru?error=invalid");
  const media = await verifyReportMedia(formData, session.id);

  const id = await createReport({
    reporterId: session.id,
    ...fields,
    severity: fields.severity,
    media,
  });
  revalidatePath("/");
  revalidatePath("/admin/laporan");
  revalidatePath("/akun/laporan");
  redirect(`/akun/laporan/${id}`);
}

export async function updateReportAction(formData: FormData) {
  const session = await getSession();
  if (!session || session.role !== "REPORTER") redirect("/403");
  const reportId = formString(formData, "reportId");
  const existing = reportId ? await getReporterReport(reportId, session.id) : null;
  if (!existing) redirect("/404");
  if (!["SUBMITTED", "REJECTED"].includes(existing.status)) redirect(`/akun/laporan/${reportId}`);

  const fields = validReportFields(formData);
  if (!fields) redirect(`/akun/laporan/${reportId}/ubah?error=invalid`);
  const media = await verifyReportMedia(formData, session.id);
  await updateReport({
    reportId,
    reporterId: session.id,
    ...fields,
    severity: fields.severity,
    media,
  });
  revalidatePath(`/akun/laporan/${reportId}`);
  revalidatePath("/admin/laporan");
  redirect(`/akun/laporan/${reportId}`);
}

export async function reviewReportAction(formData: FormData) {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") redirect("/403");

  const reportId = formString(formData, "reportId");
  const decisionValue = formString(formData, "decision");
  const decision = decisionValue === "REJECTED" ? "REJECTED" : decisionValue === "ACCEPTED" ? "ACCEPTED" : null;
  const severity = severityValue(formString(formData, "severity"));
  const reason = formString(formData, "reason");
  if (!reportId || !decision || !severity) redirect("/admin/laporan");

  const report = await getReport(reportId);
  if (!report) redirect("/404");
  if ((decision === "REJECTED" || report.severity !== severity) && !reason) {
    redirect(`/admin/laporan/${reportId}?error=reason-required`);
  }

  await reviewReport({ reportId, actorId: session.id, decision, severity, reason });
  revalidatePath("/");
  revalidatePath("/admin/laporan");
  revalidatePath(`/admin/laporan/${reportId}`);
  revalidatePath("/akun/laporan");
  revalidatePath(`/akun/laporan/${reportId}`);
  redirect(`/admin/laporan/${reportId}`);
}

export async function progressAction(formData: FormData) {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") redirect("/403");

  const reportId = formString(formData, "reportId");
  const statusLabel = formString(formData, "status");
  const status =
    statusLabel === "Dijadwalkan"
      ? "SCHEDULED"
      : statusLabel === "Dalam Perbaikan"
        ? "IN_PROGRESS"
        : statusLabel === "Selesai"
          ? "COMPLETED"
          : null;
  const scheduleAt = formString(formData, "scheduleAt") || null;
  const note = formString(formData, "note");
  if (!reportId || !status) redirect("/admin/laporan");
  if (status === "SCHEDULED" && !scheduleAt) redirect(`/admin/laporan/${reportId}/progres?error=schedule-required`);
  if (scheduleAt && Number.isNaN(Date.parse(scheduleAt))) {
    redirect(`/admin/laporan/${reportId}/progres?error=invalid-schedule`);
  }

  const beforeObjectKey = formString(formData, "beforeObjectKey");
  const afterObjectKey = formString(formData, "afterObjectKey");
  const expectedPrefix = `progress/${reportId}/${session.id}/`;
  const requiresBefore = status !== "SCHEDULED";
  const requiresAfter = status === "COMPLETED";
  if (
    (requiresBefore && !beforeObjectKey.startsWith(expectedPrefix)) ||
    (requiresAfter && !afterObjectKey.startsWith(expectedPrefix)) ||
    (beforeObjectKey && !beforeObjectKey.startsWith(expectedPrefix)) ||
    (afterObjectKey && !afterObjectKey.startsWith(expectedPrefix))
  ) {
    redirect(`/admin/laporan/${reportId}/progres?error=invalid-media`);
  }

  const mediaKeys = [beforeObjectKey, afterObjectKey].filter(Boolean);
  if (mediaKeys.length) {
    if (!isSupabaseAdminConfigured()) redirect(`/admin/laporan/${reportId}/progres?error=storage-unavailable`);
    const supabase = getSupabaseAdmin();
    if (!supabase) redirect(`/admin/laporan/${reportId}/progres?error=storage-unavailable`);
    const bucket = process.env.SUPABASE_STORAGE_BUCKET || "jalantara-media";
    for (const objectKey of mediaKeys) {
      const { data, error } = await supabase.storage.from(bucket).info(objectKey);
      const contentType = data?.metadata?.mimetype;
      const size = Number(data?.metadata?.size || 0);
      if (
        error ||
        !data ||
        !contentType ||
        !["image/jpeg", "image/png", "image/webp"].includes(contentType) ||
        !Number.isFinite(size) ||
        size <= 0 ||
        size > 5 * 1024 * 1024
      ) {
        redirect(`/admin/laporan/${reportId}/progres?error=invalid-media`);
      }
    }
  }

  await addProgress({
    reportId,
    actorId: session.id,
    status,
    scheduleAt,
    note,
    beforeObjectKey: beforeObjectKey || "",
    afterObjectKey: afterObjectKey || "",
  });
  revalidatePath("/");
  revalidatePath("/admin/laporan");
  revalidatePath(`/admin/laporan/${reportId}`);
  revalidatePath("/akun/laporan");
  revalidatePath(`/akun/laporan/${reportId}`);
  redirect(`/admin/laporan/${reportId}`);
}
