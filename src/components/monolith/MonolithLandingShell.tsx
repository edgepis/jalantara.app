"use client";

import { useLandingAccount } from "./LandingSession";
import type { ReactNode } from "react";
import Link from "next/link";
import Journey from "@/components/three/Journey";
import BeforeAfterAsphaltSlider from "./BeforeAfterAsphaltSlider";

export default function MonolithLandingShell({ mapSlot }: { mapSlot: ReactNode }) {
  const { isAdmin, accountHref, actionHref, actionLabel } = useLandingAccount();
  return (
    <>
      <main id="main-content" tabIndex={-1} className="mono-main">
        <Journey />
        <section className="mono-map-section section-pad" id="peta" tabIndex={-1} aria-labelledby="map-heading">
          <div className="mono-container">
            <p className="section-label">Peta publik</p>
            <h2 id="map-heading">Laporan terverifikasi</h2>
            {mapSlot}
          </div>
        </section>
        <section id="cara" className="mono-container section-pad" aria-labelledby="steps-heading">
          <p className="section-label">Cara melapor</p>
          <h2 id="steps-heading">Dari foto ke tindak lanjut.</h2>
          <ol className="report-steps">
            <li><h3>Foto dari tempat aman</h3><p>Siapkan 1–3 foto kerusakan. Hindari wajah orang dan pelat kendaraan.</p></li>
            <li><h3>Tandai lokasi</h3><p>Masuk, pilih titik di peta, lalu isi patokan, tingkat kerusakan, dan deskripsi. Lampirkan foto sebelum mengirim.</p></li>
            <li><h3>Pantau respons petugas</h3><p>Buka <Link href={accountHref}>{isAdmin ? "Antrean" : "Laporan saya"}</Link> untuk melihat hasil verifikasi, jadwal, atau alasan penolakan.</p></li>
          </ol>
        </section>
        <section className="mono-container section-pad mono-proof-section" id="bukti" aria-labelledby="proof-heading">
          <div>
            <p className="section-label">Ilustrasi perbaikan</p>
            <h2 id="proof-heading">Lihat bedanya.</h2>
            <p>Bandingkan dua contoh permukaan jalan. Untuk melihat foto hasil dari petugas, buka detail laporan berstatus Selesai di <a href="#peta">peta publik</a>.</p>
          </div>
          <BeforeAfterAsphaltSlider />
        </section>
        <section className="mono-closing" aria-labelledby="closing-heading">
          <div className="mono-container">
            <div>
              <h2 id="closing-heading">{isAdmin ? "Tinjau laporan warga" : "Sudah punya foto jalannya?"}</h2>
              <p>Identitas dan foto awal pelapor bersifat privat.</p>
            </div>
            <Link href={actionHref} className="mono-btn-amber">{actionLabel} <span aria-hidden="true">→</span></Link>
          </div>
        </section>
      </main>
      <footer className="mono-footer">
        <div className="mono-container">
          <a className="mono-brand" href="#beranda"><span className="mono-brand-dot" /><strong translate="no">Jalantara</strong></a>
          <nav aria-label="Navigasi footer">
            <Link href="/privasi">Privasi</Link>
            <Link href="/dukungan">Dukungan</Link>
            <Link href="/masuk">Masuk petugas</Link>
          </nav>
        </div>
      </footer>
    </>
  );
}
