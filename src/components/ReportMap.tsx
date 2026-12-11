"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useMemo, useState } from "react";
import { MapContainer, Marker, TileLayer, useMapEvents } from "react-leaflet";
import L from "leaflet";

const pin = L.divIcon({
  className: "",
  html: '<div style="width:28px;height:28px;border:4px solid white;border-radius:50%;background:#1d4ed8;box-shadow:0 4px 12px rgba(15,23,42,.35)"></div>',
  iconSize: [28, 28],
  iconAnchor: [14, 14],
});

function Picker({ onPick }: { onPick: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(event) {
      onPick(event.latlng.lat, event.latlng.lng);
    },
  });
  return null;
}

export default function ReportMap({
  initialPosition = [-3.442, 114.832],
  readOnly = false,
}: {
  initialPosition?: [number, number];
  readOnly?: boolean;
}) {
  const [position, setPosition] = useState<[number, number]>(initialPosition);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState("");
  const mapCenter = useMemo(() => position, [position]);

  useEffect(() => {
    const marker = document.querySelector(".leaflet-marker-icon");
    if (marker) marker.setAttribute("aria-label", "Pin lokasi laporan");
  }, [position]);

  function useCurrentLocation() {
    if (readOnly) return;
    if (!navigator.geolocation) {
      setLocationError("Perangkat tidak mendukung lokasi.");
      return;
    }
    setLocating(true);
    setLocationError("");
    navigator.geolocation.getCurrentPosition(
      (current) => {
        setPosition([current.coords.latitude, current.coords.longitude]);
        setLocating(false);
      },
      () => {
        setLocationError("Lokasi ditolak atau tidak tersedia. Geser pin manual pada peta.");
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 },
    );
  }

  return (
    <div className="relative h-full overflow-hidden">
      {!readOnly && <input type="hidden" name="latitude" value={position[0]} />}
      {!readOnly && <input type="hidden" name="longitude" value={position[1]} />}
      <MapContainer
        center={mapCenter}
        zoom={readOnly ? 16 : 13}
        scrollWheelZoom
        className="h-full w-full"
        aria-label="Peta pilih lokasi laporan"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {!readOnly && <Picker onPick={(lat, lng) => setPosition([lat, lng])} />}
        <Marker position={position} icon={pin} />
      </MapContainer>
      {!readOnly && (
        <button
          type="button"
          onClick={useCurrentLocation}
          className="absolute bottom-3 left-1/2 z-[1000] -translate-x-1/2 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-[#183a73] shadow-md"
        >
          {locating ? "Mencari lokasi..." : "Gunakan lokasi saya"}
        </button>
      )}
      <a
        href={`https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${position[0]},${position[1]}&heading=0&pitch=0&fov=90`}
        target="_blank"
        rel="noreferrer"
        className="absolute right-3 top-3 z-[1000] rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-[#183a73] shadow-md"
      >
        Buka Street View
      </a>
      {locationError && (
        <p role="alert" className="absolute left-3 right-3 top-3 z-[1000] rounded-lg bg-white px-3 py-2 text-xs font-semibold text-red-700 shadow-md">
          {locationError}
        </p>
      )}
    </div>
  );
}
