"use client";

import { useRef, useState } from "react";

export default function BeforeAfterAsphaltSlider() {
  const frameRef = useRef<HTMLDivElement>(null);
  const [split, setSplit] = useState(50);
  const [dragging, setDragging] = useState(false);

  function updateFromClientX(clientX: number) {
    const frame = frameRef.current;
    if (!frame) return;
    const rect = frame.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = ((clientX - rect.left) / rect.width) * 100;
    const clamped = Math.max(0, Math.min(100, Math.round(ratio)));
    setSplit(clamped);
  }

  function handlePointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if ((event.target as HTMLElement).tagName === "INPUT") return;
    setDragging(true);
    event.currentTarget.setPointerCapture(event.pointerId);
    updateFromClientX(event.clientX);
  }

  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (!dragging) return;
    updateFromClientX(event.clientX);
  }

  function handlePointerUp(event: React.PointerEvent<HTMLDivElement>) {
    setDragging(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  return (
    <div className="ba-shell">
      <div
        ref={frameRef}
        className={`ba-frame${dragging ? " is-dragging" : ""}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        {/* Base layer: AFTER (repaired smooth asphalt) */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          loading="lazy"
          src="/art/asphalt-after.jpg"
          alt="Permukaan jalan aspal baru mulus setelah perbaikan selesai"
          width={1408}
          height={768}
          className="ba-img ba-img-after"
          draggable={false}
        />

        {/* Clipped overlay: BEFORE (damaged pothole asphalt) */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          loading="lazy"
          src="/art/asphalt-before.jpg"
          alt="Permukaan jalan aspal berlubang dan retak sebelum perbaikan"
          width={1408}
          height={768}
          className="ba-img ba-img-before"
          style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
          draggable={false}
        />

        {/* Crisp amber divider & tactile drag handle */}
        <div hidden={split === 0 || split === 100} className="ba-divider" style={{ left: `${split}%` }} aria-hidden="true">
          <div className="ba-handle">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
              <path d="M9.5 7 4.5 12l5 5V7Zm5 0v10l5-5-5-5Z" />
            </svg>
          </div>
        </div>

        <span hidden={split < 25} className="ba-tag ba-tag-left mono-data" aria-hidden="true">
          SEBELUM
        </span>
        <span hidden={split > 75} className="ba-tag ba-tag-right mono-data" aria-hidden="true">
          SESUDAH
        </span>

        {/* Keyboard-accessible range control synced 1:1 with pointer split */}
        <input
          type="range"
          min={0}
          max={100}
          value={split}
          onChange={(event) => setSplit(Number(event.target.value))}
          aria-label="Geser perbandingan foto jalan sebelum dan sesudah perbaikan"
          aria-valuetext={`${split}% menampilkan kondisi sebelum perbaikan`}
          className="ba-range"
        />
      </div>

      <div className="ba-caption-row" role="group" aria-label="Tampilan perbandingan jalan">
        {[
          { label: "Sebelum", value: 100 },
          { label: "Bandingkan", value: 50 },
          { label: "Sesudah", value: 0 },
        ].map(({ label, value }) => (
          <button key={label} type="button" aria-pressed={split === value} onClick={() => setSplit(value)}>
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
