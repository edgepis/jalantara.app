import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { getReportSummary } from "@/lib/firestore-data";

export const instant = false;

export default async function SummaryPage() {
  const session = await getSession();
  if (!session) redirect("/masuk");
  if (session.role !== "ADMIN") redirect("/403");
  const { total, active, complete, rows } = await getReportSummary();

  return (
    <main className="min-h-screen bg-slate-100 p-5 md:p-8">
      <div className="mx-auto max-w-5xl">
        <Link href="/admin/laporan" className="text-sm font-semibold text-blue-700">← Antrean laporan</Link>
        <h1 className="mt-4 text-3xl font-bold">Rekap laporan</h1>
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          {[["Total", String(total)], ["Aktif", String(active)], ["Selesai", String(complete)]].map(([label, value]) => (
            <div key={label} className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-sm text-slate-500">{label}</p><p className="mt-2 text-3xl font-bold">{value}</p></div>
          ))}
        </div>
        <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-slate-500"><tr><th className="px-5 py-4">Wilayah</th><th className="px-5 py-4">Total</th><th className="px-5 py-4">Aktif</th><th className="px-5 py-4">Selesai</th></tr></thead>
            <tbody>{rows.map((row) => <tr key={row.region} className="border-b border-slate-100 last:border-b-0"><td className="px-5 py-4 font-semibold">{row.region}</td><td className="px-5 py-4">{row.total}</td><td className="px-5 py-4">{row.active}</td><td className="px-5 py-4">{row.complete}</td></tr>)}</tbody>
          </table>
        </div>
      </div>
    </main>
  );
}
