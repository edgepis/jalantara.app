export function generateStaticParams() {
  return [{ reportId: "00000000-0000-4000-8000-000000000001" }];
}

import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import {
  getPrivateMediaUrls,
  getProgressUpdates,
  getReporterReport,
  getStatusHistory,
} from "@/lib/firestore-data";
import {
  isReportEditableByReporter,
  REPORT_STATUS_LABELS,
  SEVERITY_LABELS,
} from "@/lib/report-rules";
import AppHeader from "@/components/AppHeader";
import ReportMapLoader from "@/components/ReportMapLoader";
import BackButton from "@/components/BackButton";

export const instant = false;

export default async function ReportDetailPage({
  params,
}: {
  params: Promise<{ reportId: string }>;
}) {
  const { reportId } = await params;
  const session = await getSession();
  if (!session) redirect("/masuk");
  if (session.role !== "REPORTER") redirect("/403");
  const report = await getReporterReport(reportId, session.id);
  if (!report) redirect("/404");

  const [history, progress, mediaUrls] = await Promise.all([
    getStatusHistory(reportId),
    getProgressUpdates(reportId),
    getPrivateMediaUrls(reportId, session.id, false),
  ]);

  return (
    <main className="report-page">
      <AppHeader />
      <section className="report-page-inner">
        <BackButton
          href="/akun/laporan"
          label="← Semua laporan"
          className="text-sm font-semibold text-blue-700 border-0 bg-transparent p-0 cursor-pointer"
        />
        <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 md:p-7">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500">{reportId}</p>
              <h1 className="mt-1 text-2xl font-bold">{report.streetReference}</h1>
            </div>
            <span className="w-fit rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
              {REPORT_STATUS_LABELS[report.status]}
            </span>
          </div>

          {report.status === "REJECTED" && report.rejectionReason && (
            <div role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4">
              <p className="text-xs font-bold uppercase tracking-wide text-red-800">
                Alasan penolakan
              </p>
              <p className="mt-1 text-sm text-red-900">{report.rejectionReason}</p>
            </div>
          )}

          {report.description && (
            <div className="mt-4">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Deskripsi kerusakan
              </h2>
              <p className="mt-1 text-sm leading-6 text-slate-700">{report.description}</p>
            </div>
          )}

          <dl className="mt-6 grid gap-4 border-t border-slate-200 pt-6 sm:grid-cols-3">
            <div>
              <dt className="text-xs text-slate-500">Wilayah</dt>
              <dd className="mt-1 font-semibold">{report.regionName || "Belum dipetakan"}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Tingkat kerusakan</dt>
              <dd className="mt-1 font-semibold">{SEVERITY_LABELS[report.severity]}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Tanggal laporan</dt>
              <dd className="mt-1 font-semibold">
                {new Date(report.createdAt).toLocaleDateString("id-ID")}
              </dd>
            </div>
          </dl>

          <div className="mt-6 h-64 overflow-hidden rounded-xl border border-slate-300">
            <ReportMapLoader initialPosition={[report.latitude, report.longitude]} readOnly />
          </div>

          {isReportEditableByReporter(report.status) && (
            <div className="mt-5">
              <Link
                href={`/akun/laporan/${reportId}/ubah`}
                className="inline-flex rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white"
              >
                {report.status === "REJECTED" ? "Perbaiki dan kirim ulang" : "Ubah laporan"}
              </Link>
            </div>
          )}

          {mediaUrls.report.length > 0 && (
            <div className="mt-6 border-t border-slate-200 pt-6">
              <h2 className="font-bold">Foto laporan</h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                {mediaUrls.report.map((url, index) => (
                  <a
                    key={url}
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    className="group overflow-hidden rounded-xl border border-slate-200 bg-slate-50"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={url}
                      alt={`Foto laporan ${index + 1}`}
                      className="h-40 w-full object-cover"
                    />
                    <span className="block px-3 py-2 text-xs font-semibold text-blue-700 group-hover:underline">
                      Buka foto {index + 1}
                    </span>
                  </a>
                ))}
              </div>
            </div>
          )}

          <div className="mt-6 border-t border-slate-200 pt-6">
            <h2 className="font-bold">Riwayat status</h2>
            {history.length > 0 ? (
              <ol className="mt-4 border-l-2 border-blue-200 pl-5">
                {history.map((item, index) => (
                  <li key={`${item.toStatus}-${index}`} className="relative pb-6 last:pb-0">
                    <span className="absolute -left-[27px] top-1 h-3 w-3 rounded-full bg-blue-700" />
                    <p className="font-semibold">{REPORT_STATUS_LABELS[item.toStatus]}</p>
                    <p className="mt-1 text-sm text-slate-500">
                      {new Date(item.createdAt).toLocaleString("id-ID")}
                      {item.reason ? ` · ${item.reason}` : ""}
                    </p>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-3 text-sm text-slate-500">Belum ada pembaruan status.</p>
            )}
          </div>

          {progress.length > 0 && (
            <div className="mt-6 border-t border-slate-200 pt-6">
              <h2 className="font-bold">Catatan perbaikan</h2>
              <div className="mt-3 space-y-4">
                {progress.map((item, index) => (
                  <div key={item.id} className="rounded-xl bg-slate-50 p-4">
                    <p className="font-semibold">{REPORT_STATUS_LABELS[item.status]}</p>
                    {item.scheduleAt && (
                      <p className="mt-1 text-xs font-semibold text-blue-800">
                        Jadwal perbaikan: {new Date(item.scheduleAt).toLocaleString("id-ID")}
                      </p>
                    )}
                    <p className="mt-1 text-sm text-slate-600">
                      {item.note || "Tidak ada catatan"} ·{" "}
                      {new Date(item.createdAt).toLocaleString("id-ID")}
                    </p>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      {mediaUrls.progress[index]?.before && (
                        <a
                          href={mediaUrls.progress[index].before!}
                          target="_blank"
                          rel="noreferrer"
                          className="overflow-hidden rounded-lg border border-slate-200 bg-white"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={mediaUrls.progress[index].before!}
                            alt="Foto sebelum perbaikan"
                            className="h-36 w-full object-cover"
                          />
                          <span className="block px-3 py-1.5 text-xs font-semibold text-blue-700">
                            Foto sebelum
                          </span>
                        </a>
                      )}
                      {mediaUrls.progress[index]?.after && (
                        <a
                          href={mediaUrls.progress[index].after!}
                          target="_blank"
                          rel="noreferrer"
                          className="overflow-hidden rounded-lg border border-slate-200 bg-white"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={mediaUrls.progress[index].after!}
                            alt="Foto sesudah perbaikan"
                            className="h-36 w-full object-cover"
                          />
                          <span className="block px-3 py-1.5 text-xs font-semibold text-blue-700">
                            Foto sesudah
                          </span>
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
