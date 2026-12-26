import type { Metadata } from "next";
import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { listAdminReports, listRegions } from "@/lib/firestore-data";
import { REPORT_STATUS_LABELS, type ReportStatus } from "@/lib/report-rules";
import AdminShell from "@/components/AdminShell";
import { SeverityBadge, StatusBadge } from "@/components/StatusBadge";

export const instant = false;

export const metadata: Metadata = {
  title: "Antrean Laporan Petugas",
};

type SearchParams = Promise<{
  status?: string;
  region?: string;
  severity?: string;
  q?: string;
  page?: string;
}>;

function buildQueryHref(params: {
  status?: string;
  region?: string;
  severity?: string;
  q?: string;
  page?: number;
}) {
  const qs = new URLSearchParams();
  if (params.status && params.status !== "ALL") qs.set("status", params.status);
  if (params.region && params.region !== "ALL") qs.set("region", params.region);
  if (params.severity && params.severity !== "ALL") qs.set("severity", params.severity);
  if (params.q && params.q.trim()) qs.set("q", params.q.trim());
  if (params.page && params.page > 1) qs.set("page", String(params.page));
  const query = qs.toString();
  return query ? `/admin/laporan?${query}` : "/admin/laporan";
}

export default async function AdminReportsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const session = await getSession();
  if (!session) redirect("/masuk");
  if (session.role !== "ADMIN") redirect("/403");

  const resolved = await searchParams;
  const status = resolved.status || "ALL";
  const region = resolved.region || "ALL";
  const severity = resolved.severity || "ALL";
  const query = (resolved.q || "").trim();
  const requestedPage = Number(resolved.page || "1");
  const page = Number.isFinite(requestedPage) && requestedPage > 0 ? Math.floor(requestedPage) : 1;

  const [result, regions] = await Promise.all([
    listAdminReports({
      status,
      regionId: region,
      severity,
      query,
      page,
      pageSize: 20,
    }),
    listRegions(),
  ]);

  const hasActiveFilters =
    status !== "ALL" || region !== "ALL" || severity !== "ALL" || Boolean(query);

  return (
    <AdminShell active="queue">
      <div className="page-header-row">
        <div>
          <h1 className="page-title">Antrean laporan</h1>
          <p className="page-subtitle">
            Tinjau laporan warga yang baru masuk, atur jadwal perbaikan, dan pantau penutupan di
            tiap wilayah.
          </p>
        </div>
        <Link href="/admin/rekap" className="btn-secondary">
          Buka rekap wilayah
        </Link>
      </div>

      <nav className="admin-filter-pills" aria-label="Saring cepat menurut status">
        {(
          ["ALL", "SUBMITTED", "ACCEPTED", "SCHEDULED", "IN_PROGRESS", "COMPLETED", "REJECTED"] as const
        ).map((key) => {
          const count = key === "ALL" ? result.totalAll : result.statusCounts[key];
          const active = status === key;
          return (
            <Link
              key={key}
              href={buildQueryHref({ status: key, region, severity, q: query, page: 1 })}
              aria-current={active ? "true" : undefined}
              className="admin-filter-pill"
            >
              <span>{key === "ALL" ? "Semua" : REPORT_STATUS_LABELS[key as ReportStatus]}</span>
              <span className="mono-data text-xs opacity-85">({count})</span>
            </Link>
          );
        })}
      </nav>

      <form
        method="GET"
        action="/admin/laporan"
        className="civic-card grid gap-3 md:grid-cols-[1.4fr_1fr_1fr_1fr_auto]"
      >
        <input
          type="search"
          name="q"
          aria-label="Cari patokan jalan, deskripsi, atau ID laporan"
          defaultValue={query}
          placeholder="Cari patokan, deskripsi, atau ID…"
          className="form-input"
        />
        <select
          name="status"
          aria-label="Filter status laporan"
          defaultValue={status}
          className="form-select"
        >
          <option value="ALL">Semua status</option>
          {(Object.keys(REPORT_STATUS_LABELS) as ReportStatus[]).map((key) => (
            <option key={key} value={key}>
              {REPORT_STATUS_LABELS[key]}
            </option>
          ))}
        </select>
        <select
          name="region"
          aria-label="Filter wilayah"
          defaultValue={region}
          className="form-select"
        >
          <option value="ALL">Semua wilayah</option>
          {regions.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
        <select
          name="severity"
          aria-label="Filter tingkat kerusakan"
          defaultValue={severity}
          className="form-select"
        >
          <option value="ALL">Semua tingkat</option>
          <option value="HEAVY">Berat</option>
          <option value="MEDIUM">Sedang</option>
          <option value="LIGHT">Ringan</option>
        </select>
        <div className="flex gap-2">
          <button type="submit" className="btn-primary">
            Terapkan
          </button>
          {hasActiveFilters && (
            <Link href="/admin/laporan" className="btn-secondary">
              Reset
            </Link>
          )}
        </div>
      </form>

      <p className="tabular-nums mt-4 text-xs font-semibold text-[#475569]">
        Menampilkan {result.items.length} dari {result.totalFiltered} laporan
        {hasActiveFilters ? ` (total keseluruhan: ${result.totalAll})` : ""}, halaman {result.page}{" "}
        dari {result.totalPages}.
      </p>

      <div className="report-list mt-3">
        {result.items.length > 0 ? (
          result.items.map((report) => (
            <Link
              key={report.id}
              href={`/admin/laporan/${report.id}`}
              className="report-row-card"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="mono-data text-xs font-semibold text-[#475569]">
                    #{report.id.slice(0, 8)}
                  </span>
                  <SeverityBadge severity={report.severity} />
                  <span className="tabular-nums text-xs text-[#475569]">
                    {new Date(report.createdAt).toLocaleDateString("id-ID")}
                  </span>
                </div>
                <p className="m-0 mt-1.5 text-base font-bold text-[#0e223d]">
                  {report.streetReference}
                </p>
                <p className="m-0 mt-1 text-sm text-[#475569]">
                  {report.regionName || "Wilayah belum dipetakan"}
                </p>
              </div>
              <StatusBadge status={report.status} />
            </Link>
          ))
        ) : (
          <div className="civic-card text-center">
            <p className="m-0 text-base font-bold text-[#0e223d]">
              {hasActiveFilters
                ? "Tidak ada laporan yang cocok dengan filter"
                : "Belum ada laporan yang masuk"}
            </p>
            <p className="m-0 mt-2 text-sm text-[#475569]">
              {hasActiveFilters
                ? "Ubah kata kunci pencarian atau setel ulang filter untuk melihat semua laporan."
                : "Laporan warga akan muncul di sini segera setelah dikirim."}
            </p>
            {hasActiveFilters && (
              <div className="mt-4">
                <Link href="/admin/laporan" className="btn-secondary">
                  Reset filter
                </Link>
              </div>
            )}
          </div>
        )}
      </div>

      {result.totalPages > 1 && (
        <nav className="mt-5 flex items-center justify-between gap-3" aria-label="Navigasi halaman">
          {result.page > 1 ? (
            <Link
              href={buildQueryHref({
                status,
                region,
                severity,
                q: query,
                page: result.page - 1,
              })}
              className="btn-secondary"
            >
              Halaman sebelumnya
            </Link>
          ) : (
            <span />
          )}
          {result.page < result.totalPages && (
            <Link
              href={buildQueryHref({
                status,
                region,
                severity,
                q: query,
                page: result.page + 1,
              })}
              className="btn-secondary"
            >
              Halaman berikutnya
            </Link>
          )}
        </nav>
      )}
    </AdminShell>
  );
}
