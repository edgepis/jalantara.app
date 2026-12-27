"use client";

import { useLandingAccount } from "../monolith/LandingSession";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import gsap from "gsap";

const stops = [
  { label: "Tugu Nol Kilometer", progress: 0 },
  { label: "Taman Idaman", progress: 0.18 },
  { label: "Lapangan Murjani", progress: 0.43 },
  { label: "Titik laporan", progress: 0.66 },
  { label: "Balai Kota", progress: 0.85 },
];

export default function Journey() {
  const { isAdmin, accountHref, actionHref, actionLabel } = useLandingAccount();
  const track = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [live, setLive] = useState(false);
  const [stop, setStop] = useState(0);

  useEffect(() => {
    const section = track.current!;
    const element = canvas.current!;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    gsap.registerPlugin(ScrollTrigger);

    // Preserve anchors below the hero when the model loads or motion is disabled.
    // A linked section can start just below the sticky header (scroll-margin-top).
    function setTravel(enabled: boolean) {
      const before = section.getBoundingClientRect().bottom;
      if (enabled) section.dataset.moving = "true";
      else section.removeAttribute("data-moving");
      const after = section.getBoundingClientRect().bottom;
      if (before <= 110 && after !== before) {
        window.scrollBy({ top: after - before, behavior: "instant" });
      }
    }

    function start() {
      const abort = new AbortController();
      let trigger: ScrollTrigger | undefined;
      let city: Awaited<ReturnType<typeof import("./renderer").createCity>> | undefined;
      let observer: ResizeObserver | undefined;

      function retire() {
        abort.abort();
        observer?.disconnect();
        trigger?.kill();
        city?.dispose();
        city = undefined;
        setTravel(false);
        setLive(false);
        setStop(0);
      }
      element.addEventListener("webglcontextlost", retire, { signal: abort.signal });
      async function load() {
        if (media.matches) return;
        const { createCity } = await import("./renderer");
        if (abort.signal.aborted) return;
        city = await createCity(element, abort.signal);
        if (abort.signal.aborted) return city.dispose();

        setTravel(true);
        const update = (progress: number) => {
          city?.draw(progress);
          section.style.setProperty("--distance", (progress * 100) + "%");
          const active = stops.findLastIndex((item) => progress >= item.progress - 0.065);
          setStop(active);
        };
        city.resize();
        trigger = ScrollTrigger.create({
          trigger: section,
          start: "top top",
          end: () => "+=" + (section.offsetHeight - element.clientHeight),
          onUpdate: (self) => update(self.progress),
        });
        update(trigger.progress);
        observer = new ResizeObserver(() => {
          city?.resize();
          trigger?.refresh();
          update(trigger?.progress ?? 0);
        });
        observer.observe(element);
        setLive(true);
      }
      load().catch(() => {
        if (!abort.signal.aborted) retire();
      });
      return retire;
    }

    let cleanup = start();
    function restart() {
      cleanup();
      cleanup = start();
    }
    media.addEventListener("change", restart);
    return () => {
      media.removeEventListener("change", restart);
      cleanup();
    };
  }, []);

  function goTo(progress: number) {
    const section = track.current!;
    const start = section.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: start + (section.offsetHeight - canvas.current!.clientHeight) * progress, behavior: "smooth" });
  }

  return (
    <section className="journey" ref={track} id="beranda" aria-label="Perjalanan 3D Banjarbaru">
      <div className="mono-hero" data-stop={stop}>
        <canvas ref={canvas} aria-hidden="true" className={live ? "is-ready" : ""} />
        <div className="journey-shade" />
        <div className="journey-content">
          <div className="journey-copy" hidden={stop !== 0}>
            <p className="journey-location"><span aria-hidden="true" /> Banjarbaru, Kalimantan Selatan</p>
            <h1>Jalan rusak?<br /><em>Laporkan.</em></h1>
            <p className="journey-description">Tandai lokasi, kirim foto, lalu pantau tindak lanjut dari petugas.</p>
            <div className="journey-actions">
              <Link href={actionHref} className="mono-btn-amber">{actionLabel} <span aria-hidden="true">→</span></Link>
              <a className="mono-btn-ghost" href="#peta">Lihat peta <span aria-hidden="true">↓</span></a>
            </div>
          </div>
          {stop > 0 && (
            <div className="journey-caption" key={stop}>
              <p className="journey-location">{stop === 3 ? "Simulasi pelaporan" : "Banjarbaru"}</p>
              <h2>{stop === 3 ? "Tandai kerusakan" : stops[stop].label}</h2>
              {stop === 3 && <p>Foto dari tempat aman, lalu tandai lokasinya.</p>}
              {stop === 4 && <Link href={accountHref}>{isAdmin ? "Buka antrean" : "Pantau laporan saya"} →</Link>}
            </div>
          )}
        </div>
        <div className="journey-bottom">
          {live && <>
            <div className="journey-stops" role="group" aria-label="Pilih posisi kamera">
              {stops.map(({ label, progress }, index) => (
                <button type="button" key={label} aria-current={index === stop ? "step" : undefined}
                  aria-label={label} onClick={() => goTo(progress)}>
                  <span>{label}</span>
                </button>
              ))}
            </div>
            {stop === stops.length - 1 ? (
              <a href="#peta" className="journey-next" aria-label="Buka peta publik">
                <span>Buka peta</span><span aria-hidden="true">↓</span>
              </a>
            ) : (
              <button type="button" className="journey-next" aria-label={`Lanjut ke ${stops[stop + 1].label}`}
                onClick={() => goTo(stops[stop + 1].progress)}>
                <span>{stop === 0 ? "Gulir untuk menjelajah" : "Lanjut"}</span>
                <span aria-hidden="true">↓</span>
              </button>
            )}
          </>}
          <div className="journey-source">
            <span>Ilustrasi 3D · <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a></span>
            {live && <a href="#peta">Lewati perjalanan</a>}
          </div>
        </div>
      </div>
    </section>
  );
}
