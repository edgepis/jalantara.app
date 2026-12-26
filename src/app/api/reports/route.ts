import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth";
import { createReport, updateReport, getReporterReport } from "@/lib/firestore-data";
import {
  isReportEditableByReporter,
  MAX_REPORT_IMAGES,
  normalizeSeverity,
  validateReportFields,
} from "@/lib/report-rules";
import { hasSameOrigin } from "@/lib/request-security";
import { checkRateLimit } from "@/lib/rate-limit";
import { deleteStoredObjects, verifyStoredImage, type VerifiedMedia } from "@/lib/storage-media";

export async function POST(request: NextRequest) {
  if (!hasSameOrigin(request)) {
    return NextResponse.json({ error: "Permintaan lintas origin ditolak." }, { status: 403 });
  }

  const session = await getSession();
  if (!session || session.role !== "REPORTER") {
    return NextResponse.json({ error: "Login warga diperlukan." }, { status: 401 });
  }

  const rate = checkRateLimit(`reports:${session.id}`, {
    limit: 10,
    windowMs: 10 * 60 * 1000,
  });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Terlalu banyak pengiriman laporan. Tunggu beberapa menit lalu coba lagi." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } },
    );
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Data laporan tidak valid." }, { status: 400 });
  }

  const regionId = typeof body.regionId === "string" ? body.regionId.trim() : "";
  const streetReference = typeof body.streetReference === "string" ? body.streetReference.trim() : "";
  const description = typeof body.description === "string" ? body.description.trim() : "";
  const severity = normalizeSeverity(typeof body.severity === "string" ? body.severity : "");
  const latitude = Number(body.latitude);
  const longitude = Number(body.longitude);
  const reportId = typeof body.reportId === "string" ? body.reportId.trim() : "";

  const fieldError = validateReportFields({
    regionId,
    streetReference,
    description,
    severity,
    latitude,
    longitude,
  });
  if (fieldError || !severity) {
    return NextResponse.json(
      { error: fieldError || "Lengkapi lokasi, wilayah, patokan jalan, deskripsi, dan tingkat kerusakan." },
      { status: 400 },
    );
  }

  if (!Array.isArray(body.mediaObjectKeys)) {
    return NextResponse.json({ error: "Pilih 1 sampai 3 foto untuk laporan." }, { status: 400 });
  }

  const rawKeys = body.mediaObjectKeys as unknown[];
  const uniqueKeys: string[] = Array.from(
    new Set(
      rawKeys
        .filter((value): value is string => typeof value === "string")
        .map((value) => value.trim())
        .filter(Boolean),
    ),
  );

  if (uniqueKeys.length < 1 || uniqueKeys.length > MAX_REPORT_IMAGES) {
    return NextResponse.json({ error: "Pilih 1 sampai 3 foto unik untuk laporan." }, { status: 400 });
  }

  const existing = reportId ? await getReporterReport(reportId, session.id) : null;
  if (reportId) {
    if (!existing) {
      return NextResponse.json({ error: "Laporan tidak ditemukan." }, { status: 404 });
    }
    if (!isReportEditableByReporter(existing.status)) {
      return NextResponse.json({ error: "Laporan sudah tidak dapat diubah." }, { status: 409 });
    }
  }

  const existingMediaMap = new Map(
    (existing?.media || []).map((item) => [item.objectKey, item]),
  );
  const expectedPrefix = `reports/${session.id}/`;
  const media: VerifiedMedia[] = [];

  for (const objectKey of uniqueKeys) {
    if (!objectKey.startsWith(expectedPrefix) || objectKey.includes("..")) {
      return NextResponse.json({ error: "Foto laporan tidak valid." }, { status: 400 });
    }

    const reused = existingMediaMap.get(objectKey);
    if (reused) {
      media.push(reused);
      continue;
    }

    const verified = await verifyStoredImage(objectKey, expectedPrefix);
    if (!verified.ok) {
      return NextResponse.json({ error: verified.error }, { status: verified.status });
    }
    media.push(verified.media);
  }

  try {
    if (reportId) {
      const { removedObjectKeys } = await updateReport({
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
      await deleteStoredObjects(removedObjectKeys);

      revalidatePath("/");
      revalidatePath("/admin/laporan");
      revalidatePath(`/admin/laporan/${reportId}`);
      revalidatePath("/admin/rekap");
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
    revalidatePath("/admin/rekap");
    revalidatePath("/akun/laporan");
    return NextResponse.json({ id });
  } catch (caught) {
    const message = caught instanceof Error ? caught.message : "Laporan tidak dapat disimpan.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
