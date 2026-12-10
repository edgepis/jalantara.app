"use client";

import "leaflet/dist/leaflet.css";
import Link from "next/link";
import L from "leaflet";
import { useMemo, useState } from "react";
import { MapContainer, Marker, Popup, TileLayer } from "react-leaflet";

export type PublicReportPoint = {
  id: string;
  status: string;
  latitude: number;
  longitude: number;
  region: string;
};

const statusLabels: Record<string, string> = {
  ACCEPTED: "Diterima",
  SCHEDULED: "Dijadwalkan",
  IN_PROGRESS: "Dalam Perbaikan",
  COMPLETED: "Selesai",
};

function reportIcon(status: string) {
  const colors: Record<string, string> = {
    ACCEPTED: "#1d4ed8",
    SCHEDULED: "#0369a1",
    IN_PROGRESS: "#7c3aed",
    COMPLETED: "#059669",
  };
  return L.divIcon({
    className: "",
    html: `<div style="width:32px;height:32px;border:4px solid white;border-radius:50%;background:${colors[status] || "#475569"};box-shadow:0 4px 12px rgba(15,23,42,.35)"></div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
  });
}

export default function PublicMapExplorer({ reports }: { reports: PublicReportPoint[] }) {
  const [region, setRegion] = useState("Semua wilayah");
  const [status, setStatus] = useState("Semua status");

  const regions = useMemo(
    () => ["Semua wilayah", ...Array.from(new Set(reports.map((report) => report.region).filter(Boolean)))],
    [reports],
  );

  const filteredReports = useMemo(
    () =>
      reports.filter(
        (report) =>
          (region === "Semua wilayah" || report.region === region) &&
          (status === "Semua status" || statusLabels[report.status] === status),
      ),
    [region, status, reports],
  );

  return (
    <section className="mx-auto grid max-w-[1440px] gap-5 px-5 py-5 md:px-8 lg:grid-cols-[280px_minmax(0,1fr)]">
      <aside className="rounded-2xl border border-slate-200 bg-white p-4">
        <h1 className="text-xl font-bold">Peta laporan jalan</h1>
        <p className="mt-1 text-sm leading-6 text-slate-600">
          Titik publik menampilkan laporan yang sudah diterima atau diverifikasi.
        </p>

        <div className="mt-5 space-y-4">
          <label className="block">
            <span className="text-sm font-semibold">Wilayah</span>
            <select
              value={region}
              onChange={(event) => setRegion(event.target.value)}
              className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
            >
              {regions.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-sm font-semibold">Status</span>
            <select
              value={status}
              onChange={(event) => setStatus(event.target.value)}
              className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
            >
              {["Semua status", "Diterima", "Dijadwalkan", "Dalam Perbaikan", "Selesai"].map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-5 border-t border-slate-200 pt-4">
          <p className="text-sm font-semibold">Ringkasan publik</p>
          <dl className="mt-3 grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-slate-50 p-3">
              <dt className="text-xs text-slate-500">Terdaftar</dt>
              <dd className="mt-1 text-xl font-bold">{filteredReports.length}</dd>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <dt className="text-xs text-slate-500">Selesai</dt>
              <dd className="mt-1 text-xl font-bold">
                {filteredReports.filter((report) => report.status === "COMPLETED").length}
              </dd>
            </div>
          </dl>
        </div>

        <p className="mt-5 text-xs leading-5 text-slate-500">
          Masuk untuk melihat detail laporan atau menyampaikan laporan baru.
        </p>
      </aside>

      <div className="relative min-h-[520px] overflow-hidden rounded-2xl border border-slate-300 lg:min-h-[calc(100vh-145px)]">
        <MapContainer
          center={[-6.914744, 107.60981]}
          zoom={11}
          scrollWheelZoom
          className="h-[520px] w-full lg:h-[calc(100vh-145px)]"
          aria-label="Peta laporan jalan publik"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          {filteredReports.map((report) => (
            <Marker
              key={report.id}
              position={[report.latitude, report.longitude]}
              icon={reportIcon(report.status)}
            >
              <Popup>
                <div className="min-w-44">
                  <p className="font-bold">{statusLabels[report.status]}</p>
                  <p className="mt-1 text-xs text-slate-600">{report.region}</p>
                  <Link href="/masuk" className="mt-2 inline-block text-xs font-semibold text-blue-700">
                    Masuk untuk detail
                  </Link>
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>

        <div className="pointer-events-none absolute bottom-5 left-5 right-5 z-[1000] flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:left-auto sm:w-[260px]">
          <div className="flex items-center justify-between">
            <p className="text-sm font-bold">Legenda status</p>
            <span className="text-xs text-slate-500">{filteredReports.length} titik</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {[
              ["Diterima", "bg-sky-100 text-sky-800"],
              ["Dijadwalkan", "bg-sky-100 text-sky-800"],
              ["Dalam Perbaikan", "bg-violet-100 text-violet-800"],
              ["Selesai", "bg-emerald-100 text-emerald-800"],
            ].map(([label, style]) => (
              <span key={label} className={`rounded-full px-2 py-1 text-center text-xs font-semibold ${style}`}>
                {label}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
