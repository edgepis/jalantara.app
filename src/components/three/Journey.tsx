"use client";

import { useLandingAccount } from "../monolith/LandingSession";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import gsap from "gsap";
import { cinematicEase, dampProgress, flightDuration } from "./motion";

const MANUAL_SCROLL_KEYS = new Set([
  "ArrowUp",
  "ArrowDown",
  "PageUp",
  "PageDown",
  "Home",
  "End",
  " ",
  "Spacebar",
]);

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
  const flyToRef = useRef<((progress: number) => void) | null>(null);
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
      let resizeObserver: ResizeObserver | undefined;
      let visibilityObserver: IntersectionObserver | undefined;
      let rafId = 0;
      let inView = true;
      let targetProgress = 0;
      let displayedProgress = 0;
      let lastStop = 0;
      let lastTickTime = 0;
      let lastAmbientTick = 0;
      let flight: { from: number; to: number; startTime: number; duration: number } | null = null;
      const startTime = performance.now();

      function scrollTopFor(progress: number) {
        const top = section.getBoundingClientRect().top + window.scrollY;
        const travel = Math.max(1, section.offsetHeight - element.clientHeight);
        return top + travel * progress;
      }

      function syncDom(progress: number) {
        section.style.setProperty("--distance", progress * 100 + "%");
        const active = stops.findLastIndex((item) => progress >= item.progress - 0.065);
        if (active !== lastStop) {
          lastStop = active;
          setStop(active);
        }
      }

      function stopLoop() {
        if (rafId !== 0) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
        lastTickTime = 0;
      }

      function tick(now: number) {
        rafId = 0;
        if (abort.signal.aborted || !city || !inView || document.hidden) return;
        const dt = lastTickTime > 0 ? (now - lastTickTime) * 0.001 : 0.016;
        lastTickTime = now;
        const elapsed = (now - startTime) * 0.001;

        if (flight) {
          const t = Math.min(1, Math.max(0, (now - flight.startTime) / (flight.duration * 1000)));
          const next = flight.from + (flight.to - flight.from) * cinematicEase(t);
          const velocity = dt > 1e-4 ? (next - displayedProgress) / dt : 0;
          displayedProgress = next;
          targetProgress = next;
          window.scrollTo({ top: scrollTopFor(next), behavior: "instant" });
          const stillFlying = t < 1;
          if (!stillFlying) {
            flight = null;
          }
          lastAmbientTick = now;
          city.draw(displayedProgress, elapsed, { velocity, moving: stillFlying });
          syncDom(displayedProgress);
          rafId = requestAnimationFrame(tick);
          return;
        }

        const prev = displayedProgress;
        const next = dampProgress(displayedProgress, targetProgress, dt, 7.5);
        const changed = Math.abs(next - prev) >= 1e-4 || Math.abs(next - targetProgress) >= 1e-4;
        if (changed) {
          const velocity = dt > 1e-4 ? (next - prev) / dt : 0;
          displayedProgress = next;
          lastAmbientTick = now;
          city.draw(displayedProgress, elapsed, {
            velocity,
            moving: Math.abs(next - targetProgress) >= 1e-4,
          });
          syncDom(displayedProgress);
        } else {
          const minInterval = element.clientWidth < 750 ? 83 : 42; // ~12fps mobile / ~24fps desktop
          if (now - lastAmbientTick >= minInterval) {
            lastAmbientTick = now;
            city.draw(displayedProgress, elapsed, { velocity: 0, moving: false });
          }
        }

        rafId = requestAnimationFrame(tick);
      }

      function ensureLoop() {
        if (abort.signal.aborted || !city || !inView || document.hidden || rafId !== 0) return;
        rafId = requestAnimationFrame(tick);
      }

      function cancelFlight() {
        if (!flight) return;
        flight = null;
        if (trigger) targetProgress = trigger.progress;
        ensureLoop();
      }

      function onUserKey(event: KeyboardEvent) {
        if (MANUAL_SCROLL_KEYS.has(event.key)) cancelFlight();
      }

      function onVisibilityChange() {
        if (document.hidden) {
          cancelFlight();
          stopLoop();
        } else {
          ensureLoop();
        }
      }

      function retire() {
        abort.abort();
        flyToRef.current = null;
        flight = null;
        stopLoop();
        window.removeEventListener("wheel", cancelFlight);
        window.removeEventListener("touchstart", cancelFlight);
        window.removeEventListener("keydown", onUserKey);
        document.removeEventListener("visibilitychange", onVisibilityChange);
        visibilityObserver?.disconnect();
        resizeObserver?.disconnect();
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
        city.resize();
        trigger = ScrollTrigger.create({
          trigger: section,
          start: "top top",
          end: () => "+=" + (section.offsetHeight - element.clientHeight),
          onUpdate: (self) => {
            if (flight) return;
            targetProgress = self.progress;
            ensureLoop();
          },
        });
        targetProgress = trigger.progress;
        displayedProgress = trigger.progress;
        lastAmbientTick = performance.now();
        syncDom(displayedProgress);
        city.draw(displayedProgress, (lastAmbientTick - startTime) * 0.001, {
          velocity: 0,
          moving: false,
        });

        flyToRef.current = (destination: number) => {
          const clamped = Math.min(1, Math.max(0, destination));
          const duration = flightDuration(displayedProgress, clamped);
          if (duration <= 0) {
            cancelFlight();
            window.scrollTo({ top: scrollTopFor(clamped), behavior: "instant" });
            targetProgress = clamped;
            displayedProgress = clamped;
            syncDom(displayedProgress);
            city?.draw(displayedProgress, (performance.now() - startTime) * 0.001, {
              velocity: 0,
              moving: false,
            });
            return;
          }
          flight = {
            from: displayedProgress,
            to: clamped,
            startTime: performance.now(),
            duration,
          };
          inView = true;
          ensureLoop();
        };

        resizeObserver = new ResizeObserver(() => {
          city?.resize();
          trigger?.refresh();
          if (!flight) {
            targetProgress = trigger?.progress ?? 0;
            displayedProgress = targetProgress;
          }
          syncDom(displayedProgress);
          city?.draw(displayedProgress, (performance.now() - startTime) * 0.001, {
            velocity: 0,
            moving: false,
          });
          ensureLoop();
        });
        resizeObserver.observe(element);

        if ("IntersectionObserver" in window) {
          visibilityObserver = new IntersectionObserver(
            ([entry]) => {
              inView = Boolean(entry?.isIntersecting);
              if (inView) ensureLoop();
              else if (!flight) stopLoop();
            },
            { threshold: 0.01 },
          );
          visibilityObserver.observe(section);
        }
        window.addEventListener("wheel", cancelFlight, { passive: true });
        window.addEventListener("touchstart", cancelFlight, { passive: true });
        window.addEventListener("keydown", onUserKey, { passive: true });
        document.addEventListener("visibilitychange", onVisibilityChange);
        ensureLoop();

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
    if (flyToRef.current && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      flyToRef.current(progress);
      return;
    }
    const section = track.current!;
    const start = section.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({
      top: start + (section.offsetHeight - canvas.current!.clientHeight) * progress,
      behavior: "instant",
    });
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
