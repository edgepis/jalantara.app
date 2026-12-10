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
    <section className="public-map-shell">
      <aside className="public-map-sidebar">
        <div>
          <p className="section-kicker">Jaringan jalan publik</p>
          <h1>Peta laporan jalan</h1>
        </div>
        <p className="sidebar-intro">
          Temukan kerusakan dan pantau tindak lanjut perbaikan di sekitar Anda.
        </p>

        <div className="filter-group">
          <label>
            <span>Wilayah</span>
            <select
              value={region}
              onChange={(event) => setRegion(event.target.value)}
              className="form-select"
            >
              {regions.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>
          <label>
            <span>Status</span>
            <select
              value={status}
              onChange={(event) => setStatus(event.target.value)}
              className="form-select"
            >
              {["Semua status", "Diterima", "Dijadwalkan", "Dalam Perbaikan", "Selesai"].map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="public-summary">
          <p>Ringkasan wilayah</p>
          <dl>
            <div>
              <dt>Laporan aktif</dt>
              <dd>{filteredReports.filter((report) => report.status !== "COMPLETED").length}</dd>
            </div>
            <div>
              <dt>Selesai</dt>
              <dd>{filteredReports.filter((report) => report.status === "COMPLETED").length}</dd>
            </div>
          </dl>
        </div>

        <Link href="/laporan/baru" className="report-cta">
          Laporkan kerusakan
        </Link>
      </aside>

      <div className="public-map-canvas">
        <MapContainer
          center={[-3.442, 114.832]}
          zoom={11}
          scrollWheelZoom
          className="public-leaflet"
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
                  <a
                    href={`https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${report.latitude},${report.longitude}&heading=0&pitch=0&fov=90`}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 inline-block text-xs font-semibold text-blue-700"
                  >
                    Buka Street View
                  </a>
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
