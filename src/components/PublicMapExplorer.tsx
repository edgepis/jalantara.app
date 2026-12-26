"use client";

import "leaflet/dist/leaflet.css";
import Link from "next/link";
import L from "leaflet";
import { useMemo, useState } from "react";
import { MapContainer, Marker, Popup, TileLayer } from "react-leaflet";
import {
  PUBLIC_REPORT_STATUSES,
  REPORT_STATUS_LABELS,
  SEVERITY_LABELS,
  type ReportStatus,
  type Severity,
} from "@/lib/report-rules";
import { STATUS_PIN_COLORS, StatusBadge } from "@/components/StatusBadge";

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

function reportIcon(status: ReportStatus) {
  const color = STATUS_PIN_COLORS[status] || "#475569";
  return L.divIcon({
    className: "",
    html: `<div style="width:28px;height:28px;border:3px solid #ffffff;border-radius:50%;background:${color};box-shadow:0 4px 10px rgba(14,34,61,.35)"></div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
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

  const activeCount = filteredReports.filter((report) => report.status !== "COMPLETED").length;
  const completedCount = filteredReports.filter((report) => report.status === "COMPLETED").length;

  return (
    <div className="public-map-shell">
      <aside className="public-map-sidebar" aria-label="Filter peta laporan publik">
        <div>
          <h2>Peta laporan jalan</h2>
          <p className="sidebar-intro">
            Saring laporan terverifikasi berdasarkan wilayah dan status tindak lanjut.
          </p>
        </div>

        <div className="filter-group">
          <label className="form-field">
            <span>Wilayah</span>
            <select
              value={region}
              onChange={(event) => setRegion(event.target.value)}
              className="form-select"
            >
              {regions.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
          <label className="form-field">
            <span>Status</span>
            <select
              value={status}
              onChange={(event) => setStatus(event.target.value)}
              className="form-select"
            >
              <option value="Semua status">Semua status</option>
              {PUBLIC_REPORT_STATUSES.map((item) => (
                <option key={item} value={REPORT_STATUS_LABELS[item]}>
                  {REPORT_STATUS_LABELS[item]}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="public-summary">
          <p className="public-summary-title">Ringkasan hasil filter</p>
          <dl>
            <div>
              <dt>Masih ditangani</dt>
              <dd className="mono-data">{activeCount}</dd>
            </div>
            <div>
              <dt>Sudah selesai</dt>
              <dd className="mono-data">{completedCount}</dd>
            </div>
          </dl>
        </div>

        {filteredReports.length === 0 && (
          <p className="alert-info" role="status">
            {reports.length === 0
              ? "Belum ada titik terverifikasi di peta publik."
              : "Tidak ada titik yang cocok dengan filter wilayah dan status ini."}
          </p>
        )}

        <Link href="/laporan/baru" className="btn-primary w-full">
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
                <div className="min-w-48 space-y-1.5">
                  <StatusBadge status={report.status} />
                  {report.streetReference && (
                    <p className="m-0 text-sm font-bold text-[#0e223d]">
                      {report.streetReference}
                    </p>
                  )}
                  <p className="m-0 text-xs text-[#475569]">
                    {report.region}
                    {report.severity ? `, tingkat ${SEVERITY_LABELS[report.severity]}` : ""}
                  </p>
                  {report.scheduleAt && (
                    <p className="m-0 text-xs text-[#334155]">
                      Jadwal: {new Date(report.scheduleAt).toLocaleString("id-ID")}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-3 pt-1">
                    <Link
                      href={`/laporan/${report.id}`}
                      className="text-xs font-bold text-[#144587] underline"
                    >
                      Lihat ringkasan publik
                    </Link>
                    <a
                      href={`https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${report.latitude},${report.longitude}&heading=0&pitch=0&fov=90`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs font-semibold text-[#334155] underline"
                    >
                      Buka Street View
                    </a>
                  </div>
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>

        <div className="public-map-legend" aria-label="Legenda status peta">
          <div className="public-map-legend-head">
            <p>Legenda status</p>
            <span className="mono-data">{filteredReports.length} titik</span>
          </div>
          <div className="public-map-legend-grid">
            {PUBLIC_REPORT_STATUSES.map((item) => (
              <StatusBadge key={item} status={item} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
