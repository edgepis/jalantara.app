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
  initialPosition = [-6.914744, 107.609810],
}: {
  initialPosition?: [number, number];
}) {
  const [position, setPosition] = useState<[number, number]>(initialPosition);
  const mapCenter = useMemo(() => position, [position]);

  useEffect(() => {
    const marker = document.querySelector(".leaflet-marker-icon");
    if (marker) marker.setAttribute("aria-label", "Pin lokasi laporan");
  }, [position]);

  return (
    <div className="relative h-56 overflow-hidden rounded-xl border border-slate-300">
      <input type="hidden" name="latitude" value={position[0]} />
      <input type="hidden" name="longitude" value={position[1]} />
      <MapContainer
        center={mapCenter}
        zoom={13}
        scrollWheelZoom={false}
        className="h-full w-full"
        aria-label="Peta pilih lokasi laporan"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Picker onPick={(lat, lng) => setPosition([lat, lng])} />
        <Marker position={position} icon={pin} />
      </MapContainer>
    </div>
  );
}
