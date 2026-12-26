import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getReportSummary, listReports } from "@/lib/firestore-data";
import { REPORT_STATUS_LABELS, SEVERITY_LABELS } from "@/lib/report-rules";
import { buildCsv } from "@/lib/csv";

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Login diperlukan." }, { status: 401 });
  }
  if (session.role !== "ADMIN") {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const type = request.nextUrl.searchParams.get("type") === "reports" ? "reports" : "summary";
  const dateTag = new Date().toISOString().slice(0, 10);

  if (type === "reports") {
    const reports = (await listReports()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const csv = buildCsv(
      [
        "ID Laporan",
        "Status",
        "Wilayah",
        "Tingkat Kerusakan",
        "Patokan Jalan",
        "Latitude",
        "Longitude",
        "Dibuat",
        "Diperbarui",
      ],
      reports.map((report) => [
        report.id,
        REPORT_STATUS_LABELS[report.status] || report.status,
        report.regionName || "Belum dipetakan",
        SEVERITY_LABELS[report.severity] || report.severity,
        report.streetReference,
        report.latitude,
        report.longitude,
        report.createdAt,
        report.updatedAt,
      ]),
    );

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="jalantara-laporan-${dateTag}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  }

  const summary = await getReportSummary();
  const csv = buildCsv(
    ["Wilayah", "Total", "Aktif", "Selesai", "Ditolak"],
    [
      ...summary.rows.map((row) => [row.region, row.total, row.active, row.complete, row.rejected]),
      ["TOTAL", summary.total, summary.active, summary.complete, summary.rejected],
    ],
  );

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="jalantara-rekap-${dateTag}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
