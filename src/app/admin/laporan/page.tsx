import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { listAdminReports, listRegions } from "@/lib/firestore-data";
import { REPORT_STATUS_LABELS, SEVERITY_LABELS, type ReportStatus } from "@/lib/report-rules";
import AppHeader from "@/components/AppHeader";

export const instant = false;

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
    <main className="admin-shell">
      <aside className="admin-sidebar">
        <AppHeader variant="admin" />
        <nav className="admin-nav" aria-label="Navigasi admin">
          <Link href="/admin/laporan" aria-current="page">
            Antrean laporan
          </Link>
          <Link href="/admin/rekap">Rekap wilayah</Link>
        </nav>
      </aside>
      <section className="admin-content">
        <div className="admin-heading">
          <div>
            <p className="section-kicker">Dashboard petugas</p>
            <h1>Antrean laporan</h1>
          </div>
          <Link
            href="/admin/rekap"
            className="hidden rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold sm:block"
          >
            Lihat rekap
          </Link>
        </div>

        <div className="mb-4 flex flex-wrap gap-2">
          {(["ALL", "SUBMITTED", "ACCEPTED", "SCHEDULED", "IN_PROGRESS", "COMPLETED", "REJECTED"] as const).map(
            (key) => {
              const count = key === "ALL" ? result.totalAll : result.statusCounts[key];
              const active = status === key;
              return (
                <Link
                  key={key}
                  href={buildQueryHref({ status: key, region, severity, q: query, page: 1 })}
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${
                    active
                      ? "border-blue-700 bg-blue-700 text-white"
                      : "border-slate-200 bg-white text-slate-700 hover:border-blue-300"
                  }`}
                >
                  {key === "ALL" ? "Semua" : REPORT_STATUS_LABELS[key as ReportStatus]} ({count})
                </Link>
              );
            },
          )}
        </div>

        <form
          method="GET"
          action="/admin/laporan"
          className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 md:grid-cols-[1.4fr_1fr_1fr_1fr_auto]"
        >
          <input
            type="search"
            name="q"
            defaultValue={query}
            placeholder="Cari patokan jalan, deskripsi, atau ID..."
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <select
            name="status"
            defaultValue={status}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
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
            defaultValue={region}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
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
            defaultValue={severity}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="ALL">Semua tingkat</option>
            <option value="HEAVY">Berat</option>
            <option value="MEDIUM">Sedang</option>
            <option value="LIGHT">Ringan</option>
          </select>
          <div className="flex gap-2">
            <button
              type="submit"
              className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white"
            >
              Terapkan
            </button>
            {hasActiveFilters && (
              <Link
                href="/admin/laporan"
                className="grid place-items-center rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700"
              >
                Reset
              </Link>
            )}
          </div>
        </form>

        <p className="mt-4 text-xs font-semibold text-slate-500">
          Menampilkan {result.items.length} dari {result.totalFiltered} laporan
          {hasActiveFilters ? ` (total semua: ${result.totalAll})` : ""} · Halaman {result.page} dari{" "}
          {result.totalPages}
        </p>

        <div className="mt-3 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          {result.items.length > 0 ? (
            result.items.map((report) => (
              <Link
                key={report.id}
                href={`/admin/laporan/${report.id}`}
                className="flex flex-col gap-3 border-b border-slate-200 p-5 last:border-b-0 hover:bg-slate-50 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="text-xs font-semibold text-slate-500">
                    {report.id.slice(0, 8)} ·{" "}
                    {new Date(report.createdAt).toLocaleDateString("id-ID")}
                  </p>
                  <p className="mt-1 font-bold">{report.streetReference}</p>
                  <p className="mt-1 text-sm text-slate-500">
                    {report.regionName || "Belum dipetakan"} · {SEVERITY_LABELS[report.severity]}
                  </p>
                </div>
                <span className="w-fit rounded-full bg-sky-100 px-3 py-1 text-xs font-semibold text-sky-800">
                  {REPORT_STATUS_LABELS[report.status]}
                </span>
              </Link>
            ))
          ) : (
            <div className="p-8 text-center text-sm text-slate-500">
              {hasActiveFilters
                ? "Tidak ada laporan yang cocok dengan filter saat ini."
                : "Belum ada laporan yang masuk."}
            </div>
          )}
        </div>

        {result.totalPages > 1 && (
          <div className="mt-5 flex items-center justify-between">
            {result.page > 1 ? (
              <Link
                href={buildQueryHref({
                  status,
                  region,
                  severity,
                  q: query,
                  page: result.page - 1,
                })}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700"
              >
                ← Sebelumnya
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
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700"
              >
                Berikutnya →
              </Link>
            )}
          </div>
        )}
      </section>
    </main>
  );
}
