"use client";

import "leaflet/dist/leaflet.css";
import { useLandingAccount } from "./monolith/LandingSession";
import Link from "next/link";
import L from "leaflet";
import { useEffect, useMemo, useRef, useState } from "react";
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

function reportIcon(status: ReportStatus, selected: boolean) {
  const color = STATUS_PIN_COLORS[status] || "#475569";
  const border = selected ? "#ffcd30" : "#ffffff";
  return L.divIcon({
    className: "",
    html: `<div style="width:28px;height:28px;border:3px solid ${border};border-radius:50%;background:${color};box-shadow:0 4px 10px rgba(14,34,61,.35)"></div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

function showResults(map: L.Map, reports: PublicReportPoint[]) {
  map.closePopup();
  if (reports.length === 0) {
    map.setView([-3.442, 114.832], 11, { animate: false });
    return;
  }
  const points = reports.map(({ latitude, longitude }) => L.latLng(latitude, longitude));
  map.fitBounds(L.latLngBounds(points), { padding: [36, 36], maxZoom: 16, animate: false });
}

export default function PublicMapExplorer({
  reports,
  regionNames = [],
}: {
  reports: PublicReportPoint[];
  regionNames?: string[];
}) {
  const { actionHref, actionLabel } = useLandingAccount();
  const [map, setMap] = useState<L.Map | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const pendingFit = useRef<IntersectionObserver | null>(null);
  const [touchPan, setTouchPan] = useState(false);
  const touchScreen = window.matchMedia("(any-pointer: coarse)").matches;
  const markers = useRef(new Map<string, L.Marker>());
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

  useEffect(() => {
    if (!map) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting || pendingFit.current !== observer) return;
      cancelFit();
      showResults(map, filteredReports);
    });
    pendingFit.current = observer;
    observer.observe(map.getContainer());
    map.on("dragstart zoomstart", cancelFit);
    return () => {
      cancelFit();
      map.off("dragstart zoomstart", cancelFit);
    };
  }, [map, filteredReports]);

  function cancelFit() {
    pendingFit.current?.disconnect();
    pendingFit.current = null;
  }

  function toggleTouchPan() {
    if (!map) return;
    if (touchPan) map.dragging.disable();
    else map.dragging.enable();
    setTouchPan(!touchPan);
  }

  function selectReport(report: PublicReportPoint) {
    if (!map) return;
    cancelFit();
    setSelected(report.id);
    map.setView([report.latitude, report.longitude], 16, { animate: false });
    markers.current.get(report.id)?.openPopup();
    map.getContainer().scrollIntoView({ block: "nearest" });
  }

  function resetView() {
    cancelFit();
    setSelected(null);
    if (map) showResults(map, filteredReports);
  }

  const activeCount = filteredReports.filter((report) => report.status !== "COMPLETED").length;
  const completedCount = filteredReports.filter((report) => report.status === "COMPLETED").length;

  return (
    <div className="public-map-shell">
      <aside className="public-map-sidebar" aria-label="Filter peta laporan publik">
        <div className="filter-group">
          <label className="form-field">
            <span>Wilayah</span>
            <select
              value={region}
              onChange={(event) => { setRegion(event.target.value); setSelected(null); }}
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
              onChange={(event) => { setStatus(event.target.value); setSelected(null); }}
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
          <p className="public-summary-title" aria-live="polite">{filteredReports.length} laporan</p>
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

        {reports.length === 0 ? (
          <div className="report-empty">
            <p>Belum ada laporan terverifikasi.</p>
            <Link href={actionHref}>{actionLabel}</Link>
          </div>
        ) : filteredReports.length === 0 ? (
          <div className="report-empty">
            <p>Tidak ada laporan yang cocok.</p>
            <button type="button" onClick={() => {
              setRegion("Semua wilayah");
              setStatus("Semua status");
            }}>Hapus filter</button>
          </div>
        ) : (
          <>
            <button className="show-results" type="button" onClick={resetView}>Tampilkan semua hasil</button>
            <ul className="report-results" aria-label="Hasil pencarian laporan">
              {filteredReports.map((report) => (
                <li key={report.id} className={selected === report.id ? "is-selected" : ""}>
                  <button type="button" aria-pressed={selected === report.id} onClick={() => selectReport(report)}>
                    <strong>{report.streetReference || report.region}</strong>
                    <StatusBadge status={report.status} />
                  </button>
                  <Link href={`/laporan/${report.id}`}>
                    {report.hasAfterPhoto ? "Lihat foto hasil" : "Lihat detail"}
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </aside>

      <div className="public-map-canvas">
        {touchScreen && (
          <button type="button" className="map-pan" aria-pressed={touchPan} onClick={toggleTouchPan}>
            {touchPan ? "Selesai menggeser" : "Geser peta"}
          </button>
        )}
        <MapContainer
          ref={setMap}
          center={[-3.44045, 114.83092]}
          zoom={17}
          scrollWheelZoom={false}
          dragging={!touchScreen}
          className="public-leaflet"
          aria-label="Peta laporan jalan publik"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          {filteredReports.map((report) => (
            <Marker
              key={report.id}
              position={[report.latitude, report.longitude]}
              ref={(instance) => {
                if (instance) markers.current.set(report.id, instance);
                else markers.current.delete(report.id);
              }}
              title={report.streetReference || report.region}
              eventHandlers={{
                popupopen: () => setSelected(report.id),
                popupclose: () => setSelected((current) => current === report.id ? null : current),
              }}
              icon={reportIcon(report.status, selected === report.id)}
              zIndexOffset={selected === report.id ? 1000 : 0}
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
