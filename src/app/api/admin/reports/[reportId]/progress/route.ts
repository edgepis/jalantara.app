import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth";
import { addProgress, getProgressUpdates, getReport } from "@/lib/firestore-data";
import { normalizeProgressStatus, validateProgressInput } from "@/lib/report-rules";
import { hasSameOrigin } from "@/lib/request-security";
import { verifyStoredImage } from "@/lib/storage-media";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ reportId: string }> },
) {
  if (!hasSameOrigin(request)) {
    return NextResponse.json({ error: "Permintaan lintas origin ditolak." }, { status: 403 });
  }

  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Login diperlukan." }, { status: 401 });
  }
  if (session.role !== "ADMIN") {
    return NextResponse.json({ error: "Hanya petugas yang dapat memperbarui progres." }, { status: 403 });
  }

  const { reportId } = await context.params;
  if (!reportId) {
    return NextResponse.json({ error: "ID laporan tidak valid." }, { status: 400 });
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Data progres tidak valid." }, { status: 400 });
  }

  const status = normalizeProgressStatus(typeof body.status === "string" ? body.status : "");
  const scheduleAtRaw = typeof body.scheduleAt === "string" ? body.scheduleAt.trim() : "";
  const scheduleAt = scheduleAtRaw || null;
  const note = typeof body.note === "string" ? body.note.trim() : "";
  const beforeObjectKey = typeof body.beforeObjectKey === "string" ? body.beforeObjectKey.trim() : "";
  const afterObjectKey = typeof body.afterObjectKey === "string" ? body.afterObjectKey.trim() : "";

  if (!status) {
    return NextResponse.json({ error: "Status progres tidak valid." }, { status: 400 });
  }

  const [report, existingUpdates] = await Promise.all([
    getReport(reportId),
    getProgressUpdates(reportId),
  ]);
  if (!report) {
    return NextResponse.json({ error: "Laporan tidak ditemukan." }, { status: 404 });
  }

  const hasExistingBeforePhoto = existingUpdates.some((item) => Boolean(item.beforeObjectKey));
  const validationError = validateProgressInput({
    currentStatus: report.status,
    nextStatus: status,
    scheduleAt,
    note,
    hasExistingBeforePhoto,
    beforeObjectKey,
    afterObjectKey,
  });
  if (validationError) {
    const httpStatus =
      validationError.includes("belum diterima") || validationError.includes("tidak dapat diubah")
        ? 409
        : 400;
    return NextResponse.json({ error: validationError }, { status: httpStatus });
  }

  const expectedPrefix = `progress/${reportId}/${session.id}/`;
  for (const key of [beforeObjectKey, afterObjectKey].filter(Boolean)) {
    const verified = await verifyStoredImage(key, expectedPrefix);
    if (!verified.ok) {
      return NextResponse.json({ error: verified.error }, { status: verified.status });
    }
  }

  try {
    await addProgress({
      reportId,
      actorId: session.id,
      status,
      scheduleAt,
      note,
      beforeObjectKey,
      afterObjectKey,
    });

    revalidatePath("/");
    revalidatePath("/admin/laporan");
    revalidatePath(`/admin/laporan/${reportId}`);
    revalidatePath(`/admin/laporan/${reportId}/progres`);
    revalidatePath("/admin/rekap");
    revalidatePath("/akun/laporan");
    revalidatePath(`/akun/laporan/${reportId}`);

    return NextResponse.json({ ok: true, status });
  } catch (caught) {
    const message = caught instanceof Error ? caught.message : "Progres tidak dapat disimpan.";
    return NextResponse.json({ error: message }, { status: 409 });
  }
}
