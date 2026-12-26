import { connection } from "next/server";
import { redirect } from "next/navigation";
import { getPublicReport } from "@/lib/firestore-data";
import { REPORT_STATUS_LABELS, SEVERITY_LABELS } from "@/lib/report-rules";
import AppHeader from "@/components/AppHeader";
import ReportMapLoader from "@/components/ReportMapLoader";
import BackButton from "@/components/BackButton";

export const instant = false;

export function generateStaticParams() {
  return [{ reportId: "00000000-0000-4000-8000-000000000001" }];
}

export default async function PublicReportDetailPage({
  params,
}: {
  params: Promise<{ reportId: string }>;
}) {
  await connection();
  const { reportId } = await params;
  const report = await getPublicReport(reportId);
  if (!report) redirect("/404");

  return (
    <main className="report-page">
      <AppHeader />
      <section className="report-page-inner">
        <BackButton
          href="/#peta"
          label="← Kembali ke peta publik"
          className="text-sm font-semibold text-blue-700 border-0 bg-transparent p-0 cursor-pointer"
        />

        <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 md:p-7">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Ringkasan publik · {report.id.slice(0, 8)}
              </p>
              <h1 className="mt-1 text-2xl font-bold">
                {report.streetReference || "Titik laporan jalan"}
              </h1>
            </div>
            <span className="w-fit rounded-full bg-sky-100 px-3 py-1 text-xs font-semibold text-sky-800">
              {REPORT_STATUS_LABELS[report.status]}
            </span>
          </div>

          <dl className="mt-6 grid gap-4 border-t border-slate-200 pt-6 sm:grid-cols-4">
            <div>
              <dt className="text-xs text-slate-500">Wilayah</dt>
              <dd className="mt-1 font-semibold">{report.region || "Belum dipetakan"}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Tingkat kerusakan</dt>
              <dd className="mt-1 font-semibold">
                {report.severity ? SEVERITY_LABELS[report.severity] : "Belum ditentukan"}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Jadwal perbaikan</dt>
              <dd className="mt-1 font-semibold">
                {report.scheduleAt
                  ? new Date(report.scheduleAt).toLocaleString("id-ID")
                  : "Belum dijadwalkan"}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Pembaruan terakhir</dt>
              <dd className="mt-1 font-semibold">
                {new Date(report.updatedAt).toLocaleString("id-ID")}
              </dd>
            </div>
          </dl>

          <div className="mt-6 h-64 overflow-hidden rounded-xl border border-slate-300">
            <ReportMapLoader initialPosition={[report.latitude, report.longitude]} readOnly />
          </div>

          {report.status === "COMPLETED" && report.afterPhotoUrl && (
            <div className="mt-6 border-t border-slate-200 pt-6">
              <h2 className="font-bold">Foto hasil perbaikan</h2>
              <a
                href={report.afterPhotoUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-3 inline-block overflow-hidden rounded-xl border border-slate-200"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={report.afterPhotoUrl}
                  alt="Foto hasil perbaikan jalan"
                  className="max-h-72 w-auto object-cover"
                />
              </a>
            </div>
          )}

          <div className="mt-6 border-t border-slate-200 pt-6">
            <h2 className="font-bold">Riwayat status publik</h2>
            {report.timeline.length > 0 ? (
              <ol className="mt-4 border-l-2 border-blue-200 pl-5">
                {report.timeline.map((item, index) => (
                  <li key={`${item.status}-${index}`} className="relative pb-5 last:pb-0">
                    <span className="absolute -left-[27px] top-1 h-3 w-3 rounded-full bg-blue-700" />
                    <p className="font-semibold">{REPORT_STATUS_LABELS[item.status]}</p>
                    <p className="mt-1 text-sm text-slate-500">
                      {new Date(item.createdAt).toLocaleString("id-ID")}
                    </p>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-3 text-sm text-slate-500">Belum ada catatan riwayat publik.</p>
            )}
          </div>

          <p className="mt-6 border-t border-slate-200 pt-4 text-xs text-slate-500">
            Demi privasi, identitas pelapor dan foto laporan awal hanya dapat diakses oleh pelapor dan petugas berwenang.
          </p>
        </div>
      </section>
    </main>
  );
}
