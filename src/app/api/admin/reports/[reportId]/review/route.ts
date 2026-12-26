import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth";
import { getReport, reviewReport } from "@/lib/firestore-data";
import { normalizeSeverity, validateReviewInput } from "@/lib/report-rules";
import { hasSameOrigin } from "@/lib/request-security";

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
    return NextResponse.json({ error: "Hanya petugas yang dapat meninjau laporan." }, { status: 403 });
  }

  const { reportId } = await context.params;
  if (!reportId) {
    return NextResponse.json({ error: "ID laporan tidak valid." }, { status: 400 });
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Data tinjauan tidak valid." }, { status: 400 });
  }

  const decision =
    body.decision === "ACCEPTED" || body.decision === "REJECTED" ? body.decision : null;
  const severity = normalizeSeverity(typeof body.severity === "string" ? body.severity : "");
  const reason = typeof body.reason === "string" ? body.reason.trim() : "";

  if (!decision || !severity) {
    return NextResponse.json(
      { error: "Keputusan dan tingkat kerusakan harus valid." },
      { status: 400 },
    );
  }

  const report = await getReport(reportId);
  if (!report) {
    return NextResponse.json({ error: "Laporan tidak ditemukan." }, { status: 404 });
  }

  const validationError = validateReviewInput({
    currentStatus: report.status,
    currentSeverity: report.severity,
    decision,
    severity,
    reason,
  });
  if (validationError) {
    const status = validationError.includes("tidak dapat ditinjau") ? 409 : 400;
    return NextResponse.json({ error: validationError }, { status });
  }

  try {
    await reviewReport({
      reportId,
      actorId: session.id,
      decision,
      severity,
      reason,
    });

    revalidatePath("/");
    revalidatePath("/admin/laporan");
    revalidatePath(`/admin/laporan/${reportId}`);
    revalidatePath("/admin/rekap");
    revalidatePath("/akun/laporan");
    revalidatePath(`/akun/laporan/${reportId}`);

    return NextResponse.json({ ok: true, status: decision });
  } catch (caught) {
    const message = caught instanceof Error ? caught.message : "Keputusan laporan tidak dapat disimpan.";
    return NextResponse.json({ error: message }, { status: 409 });
  }
}
