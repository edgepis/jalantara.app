import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth";
import { createReport, updateReport, getReporterReport, type Severity } from "@/lib/firestore-data";
import { getSupabaseAdmin, isSupabaseAdminConfigured } from "@/lib/supabase-admin";
import { hasSameOrigin } from "@/lib/request-security";

const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

function severityValue(value: string): Severity | null {
  if (value === "LIGHT" || value === "Ringan") return "LIGHT";
  if (value === "MEDIUM" || value === "Sedang") return "MEDIUM";
  if (value === "HEAVY" || value === "Berat") return "HEAVY";
  return null;
}

export async function POST(request: NextRequest) {
  if (!hasSameOrigin(request)) {
    return NextResponse.json({ error: "Permintaan lintas origin ditolak." }, { status: 403 });
  }

  const session = await getSession();
  if (!session || session.role !== "REPORTER") {
    return NextResponse.json({ error: "Login warga diperlukan." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Data laporan tidak valid." }, { status: 400 });
  }

  const regionId = typeof body.regionId === "string" ? body.regionId.trim() : "";
  const streetReference = typeof body.streetReference === "string" ? body.streetReference.trim() : "";
  const description = typeof body.description === "string" ? body.description.trim() : "";
  const severity = severityValue(typeof body.severity === "string" ? body.severity : "");
  const latitude = Number(body.latitude);
  const longitude = Number(body.longitude);
  const reportId = typeof body.reportId === "string" ? body.reportId.trim() : "";

  if (
    !regionId ||
    streetReference.length < 3 ||
    description.length < 10 ||
    !severity ||
    !Number.isFinite(latitude) ||
    latitude < -90 ||
    latitude > 90 ||
    !Number.isFinite(longitude) ||
    longitude < -180 ||
    longitude > 180
  ) {
    return NextResponse.json({ error: "Lengkapi lokasi, wilayah, patokan jalan, deskripsi, dan tingkat kerusakan." }, { status: 400 });
  }

  if (!Array.isArray(body.mediaObjectKeys) || body.mediaObjectKeys.length < 1 || body.mediaObjectKeys.length > 3) {
    return NextResponse.json({ error: "Pilih 1 sampai 3 foto untuk laporan." }, { status: 400 });
  }
  if (!isSupabaseAdminConfigured()) {
    return NextResponse.json({ error: "Supabase Storage belum dikonfigurasi." }, { status: 503 });
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase Admin tidak tersedia." }, { status: 503 });
  }

  const bucket = process.env.SUPABASE_STORAGE_BUCKET || "jalantara-media";
  const media: Array<{ objectKey: string; contentType: string; size: number }> = [];
  for (const value of body.mediaObjectKeys) {
    if (typeof value !== "string" || !value.startsWith(`reports/${session.id}/`)) {
      return NextResponse.json({ error: "Foto laporan tidak valid." }, { status: 400 });
    }

    let contentType = "image/unknown";
    let size = 0;
    let verified = false;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const { data, error } = await supabase.storage.from(bucket).info(value);
      if (!error && data) {
        const metadata = data.metadata as { mimetype?: unknown; size?: unknown } | undefined;
        if (typeof metadata?.mimetype !== "string" || !allowedTypes.has(metadata.mimetype)) break;
        contentType = metadata.mimetype;
        const metadataSize = Number(metadata?.size || 0);
        if (!Number.isFinite(metadataSize) || metadataSize <= 0 || metadataSize > 5 * 1024 * 1024) break;
        size = metadataSize;
        verified = true;
        break;
      }
      if (attempt < 2) await new Promise((resolve) => setTimeout(resolve, 400));
    }
    if (!verified) {
      return NextResponse.json({ error: "Foto belum tersimpan dengan benar. Unggah ulang foto laporan." }, { status: 400 });
    }
    media.push({ objectKey: value, contentType, size });
  }

  try {
    if (reportId) {
      const existing = await getReporterReport(reportId, session.id);
      if (!existing) {
        return NextResponse.json({ error: "Laporan tidak ditemukan." }, { status: 404 });
      }
      if (!["SUBMITTED", "REJECTED"].includes(existing.status)) {
        return NextResponse.json({ error: "Laporan sudah tidak dapat diubah." }, { status: 409 });
      }
      await updateReport({
        reportId,
        reporterId: session.id,
        regionId,
        latitude,
        longitude,
        streetReference,
        description,
        severity,
        media,
      });
      revalidatePath("/");
      revalidatePath("/admin/laporan");
      revalidatePath("/akun/laporan");
      revalidatePath(`/akun/laporan/${reportId}`);
      return NextResponse.json({ id: reportId });
    }

    const id = await createReport({
      reporterId: session.id,
      regionId,
      latitude,
      longitude,
      streetReference,
      description,
      severity,
      media,
    });
    revalidatePath("/");
    revalidatePath("/admin/laporan");
    revalidatePath("/akun/laporan");
    return NextResponse.json({ id });
  } catch (caught) {
    const message = caught instanceof Error ? caught.message : "Laporan tidak dapat disimpan.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
