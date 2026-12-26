"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { type ReactNode, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import type { TerrainFilter } from "@/components/three/TopographicTerrainStage";
import BeforeAfterAsphaltSlider from "@/components/monolith/BeforeAfterAsphaltSlider";

const TopographicTerrainStage = dynamic(
  () => import("@/components/three/TopographicTerrainStage"),
  {
    ssr: false,
    loading: () => (
      <div className="mono-terrain-fallback" role="status" aria-live="polite">
        <span className="sr-only">Memuat peta kontur 3D Banjarbaru…</span>
      </div>
    ),
  },
);

const TERRAIN_FILTERS: Array<{
  id: TerrainFilter;
  label: string;
  dotColor: string;
}> = [
  { id: "all", label: "Semua", dotColor: "#E2E8F0" },
  { id: "damaged", label: "Rusak", dotColor: "#F2B705" },
  { id: "progress", label: "Dikerjakan", dotColor: "#A855F7" },
  { id: "completed", label: "Selesai", dotColor: "#10B981" },
];

export default function MonolithLandingShell({
  metricsSlot,
  mapSlot,
}: {
  metricsSlot: ReactNode;
  mapSlot: ReactNode;
}) {
  const mainRef = useRef<HTMLElement>(null);
  const [filter, setFilter] = useState<TerrainFilter>("all");
  const [paused, setPaused] = useState(false);

  // Subtle GSAP reveal + Lenis fine-pointer smooth scroll (automatically off for reduced motion & touch)
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const mm = gsap.matchMedia();

    mm.add("(prefers-reduced-motion: no-preference) and (pointer: fine)", () => {
      const lenis = new Lenis({
        lerp: 0.12,
        prevent: (node) => Boolean(node.closest(".leaflet-container")),
      });
      const tick = (timeSec: number) => lenis.raf(timeSec * 1000);
      lenis.on("scroll", ScrollTrigger.update);
      gsap.ticker.add(tick);
      return () => {
        gsap.ticker.remove(tick);
        lenis.destroy();
      };
    });

    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const mainEl = mainRef.current;
      if (!mainEl) return;

      gsap.fromTo(
        mainEl.querySelectorAll(".mono-hero-reveal"),
        { y: 14 },
        {
          y: 0,
          duration: 0.55,
          stagger: 0.06,
          ease: "power3.out",
          clearProps: "transform",
        },
      );

      mainEl.querySelectorAll<HTMLElement>(".mono-scroll-reveal").forEach((el) => {
        gsap.fromTo(
          el,
          { y: 20 },
          {
            y: 0,
            duration: 0.58,
            ease: "power3.out",
            clearProps: "transform",
            scrollTrigger: {
              trigger: el,
              start: "top 88%",
              once: true,
            },
          },
        );
      });
    });

    return () => {
      mm.revert();
    };
  }, []);

  return (
    <>
      <main id="main-content" tabIndex={-1} ref={mainRef} className="mono-main">
        {/* ---------- 01. FULL-BLEED 3D TOPOGRAPHIC MONOLITH HERO ---------- */}
        <section className="mono-hero" id="beranda" aria-label="Peta topografi 3D Jalantara">
          <div className="mono-hero-canvas-layer">
            <TopographicTerrainStage filter={filter} paused={paused} />
          </div>

          <div className="mono-hero-overlay">
            <div className="mono-hero-copy">
              <p className="mono-hero-coord mono-data mono-hero-reveal">
                -3.442°S &nbsp; 114.832°E &nbsp;·&nbsp; BANJARBARU
              </p>
              <h1 className="mono-hero-reveal">
                Lapor jalan.
                <br />
                Pantau tuntas.
              </h1>
              <p className="mono-hero-sub mono-hero-reveal">
                Peta kerusakan jalan terbuka dengan bukti foto hasil perbaikan.
              </p>
              <div className="mono-hero-actions mono-hero-reveal">
                <Link href="/laporan/baru" className="mono-btn-amber">
                  Laporkan kerusakan
                </Link>
                <a href="#peta" className="mono-btn-ghost">
                  Lihat peta publik
                </a>
              </div>
            </div>

            <div className="mono-hero-controls mono-hero-reveal">
              <div
                className="mono-filter-bar"
                role="group"
                aria-label="Sorot status laporan pada model 3D"
              >
                {TERRAIN_FILTERS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={filter === item.id}
                    onClick={() => setFilter(item.id)}
                    className="mono-filter-pill"
                  >
                    <span
                      className="mono-filter-dot"
                      style={{ backgroundColor: item.dotColor }}
                      aria-hidden="true"
                    />
                    {item.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                aria-pressed={paused}
                onClick={() => setPaused((prev) => !prev)}
                className="mono-motion-btn"
                aria-label={paused ? "Putar animasi peta 3D" : "Jeda animasi peta 3D"}
              >
                {paused ? "Putar 3D" : "Jeda 3D"}
              </button>
            </div>
          </div>
        </section>

        {/* ---------- 02. INTERACTIVE BEFORE / AFTER PROOF SLIDER ---------- */}
        <section className="mono-proof-section" id="bukti" aria-labelledby="bukti-heading">
          <div className="mono-container mono-proof-grid mono-scroll-reveal">
            <div className="mono-proof-copy">
              <p className="mono-kicker mono-data">BUKTI NYATA</p>
              <h2 id="bukti-heading">Sebelum &amp; Sesudah</h2>
              <p className="mono-proof-lead">
                Setiap laporan ditutup dengan foto hasil perbaikan terbuka untuk publik.
              </p>

              <ol className="mono-steps-mini" aria-label="Tiga langkah singkat">
                <li>
                  <span className="mono-data">01</span> Tandai titik &amp; foto
                </li>
                <li>
                  <span className="mono-data">02</span> Verifikasi petugas
                </li>
                <li>
                  <span className="mono-data">03</span> Selesai &amp; foto hasil
                </li>
              </ol>
            </div>

            <BeforeAfterAsphaltSlider />
          </div>
        </section>

        {/* ---------- 03. LIVE OPENSTREETMAP PUBLIC EXPLORER ---------- */}
        <section className="mono-map-section" id="peta" aria-labelledby="peta-heading">
          <div className="mono-container">
            <div className="mono-map-head mono-scroll-reveal">
              <div>
                <p className="mono-kicker mono-data">PETA PUBLIK TERVERIFIKASI</p>
                <h2 id="peta-heading">Titik kerusakan jalan</h2>
              </div>
              <div className="mono-map-metrics">{metricsSlot}</div>
            </div>
          </div>

          <div className="mono-map-frame">{mapSlot}</div>
        </section>

        {/* ---------- 04. COMPACT ARCHITECTURAL CLOSING BAND ---------- */}
        <section className="mono-closing" aria-labelledby="closing-heading">
          <div className="mono-container mono-closing-inner">
            <div>
              <h2 id="closing-heading">Temukan jalan rusak di sekitar Anda?</h2>
              <p>Identitas pelapor privat. Lokasi terverifikasi, jadwal, dan foto hasil terbuka.</p>
            </div>
            <div className="mono-closing-actions">
              <Link href="/laporan/baru" className="mono-btn-amber">
                Buat laporan
              </Link>
              <Link href="/masuk" className="mono-btn-ghost">
                Masuk panel petugas
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="mono-footer">
        <div className="mono-container mono-footer-inner">
          <p>
            <span translate="no">JALANTARA</span> · Banjarbaru, Kalimantan Selatan
          </p>
          <nav aria-label="Navigasi footer">
            <Link href="/privasi">Privasi</Link>
            <Link href="/dukungan">Dukungan</Link>
            <Link href="/masuk">Masuk</Link>
          </nav>
        </div>
      </footer>
    </>
  );
}
