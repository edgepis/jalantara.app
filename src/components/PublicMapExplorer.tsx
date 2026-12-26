"use client";

import "leaflet/dist/leaflet.css";
import Link from "next/link";
import L from "leaflet";
import { useMemo, useState } from "react";
import { MapContainer, Marker, Popup, TileLayer } from "react-leaflet";
import { REPORT_STATUS_LABELS, SEVERITY_LABELS, type ReportStatus, type Severity } from "@/lib/report-rules";

export type PublicReportPoint = {
  id: string;
  status: ReportStatus;
  latitude: number;
  longitude: number;
  region: string;
  streetReference: string;
  severity: Severity | null;
  scheduleAt: string | null;
  updatedAt: string;
  hasAfterPhoto: boolean;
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

export default function PublicMapExplorer({
  reports,
  regionNames = [],
}: {
  reports: PublicReportPoint[];
  regionNames?: string[];
}) {
  const [region, setRegion] = useState("Semua wilayah");
  const [status, setStatus] = useState("Semua status");

  const regions = useMemo(() => {
    const merged = Array.from(
      new Set([
        ...regionNames.filter(Boolean),
        ...reports.map((report) => report.region).filter(Boolean),
      ]),
    ).sort((a, b) => a.localeCompare(b, "id"));
    return ["Semua wilayah", ...merged];
  }, [regionNames, reports]);

  const filteredReports = useMemo(
    () =>
      reports.filter(
        (report) =>
          (region === "Semua wilayah" || report.region === region) &&
          (status === "Semua status" || REPORT_STATUS_LABELS[report.status] === status),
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
                <div className="min-w-48 space-y-1">
                  <p className="font-bold">{REPORT_STATUS_LABELS[report.status]}</p>
                  {report.streetReference && (
                    <p className="text-xs font-semibold text-slate-800">{report.streetReference}</p>
                  )}
                  <p className="text-xs text-slate-600">
                    {report.region}
                    {report.severity ? ` · Tingkat ${SEVERITY_LABELS[report.severity]}` : ""}
                  </p>
                  {report.scheduleAt && (
                    <p className="text-xs text-slate-600">
                      Jadwal: {new Date(report.scheduleAt).toLocaleString("id-ID")}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-3 pt-1">
                    <Link
                      href={`/laporan/${report.id}`}
                      className="text-xs font-semibold text-blue-700 underline"
                    >
                      Lihat ringkasan publik
                    </Link>
                    <a
                      href={`https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${report.latitude},${report.longitude}&heading=0&pitch=0&fov=90`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs font-semibold text-slate-700 underline"
                    >
                      Buka Street View
                    </a>
                  </div>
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
