import { connection } from "next/server";
import Link from "next/link";
import { Suspense } from "react";
import { listPublicReports, listRegions } from "@/lib/firestore-data";
import PublicMapLoader from "@/components/PublicMapLoader";
import AppHeader from "@/components/AppHeader";

export const instant = false;

export default function Home() {
  return (
    <main className="landing-page">
      <AppHeader />

      <section className="landing-hero" id="beranda">
        <div className="landing-hero-grid">
          <div className="landing-hero-copy">
            <p className="landing-kicker">Jaringan jalan Banjarbaru & Kalimantan Selatan</p>
            <h1>
              Jalan rusak,
              <br />
              <em>menjadi terlihat.</em>
            </h1>
            <p className="landing-lead">
              Laporkan kerusakan jalan dengan lokasi dan bukti. Pantau keputusan, jadwal,
              hingga pekerjaan selesai dalam satu alur yang terbuka.
            </p>
            <div className="landing-actions">
              <Link href="/laporan/baru" className="landing-primary">Laporkan kerusakan</Link>
              <a href="#peta" className="landing-secondary">Lihat peta publik</a>
            </div>
          </div>

          <div className="landing-live" aria-label="Ringkasan layanan publik">
            <div className="landing-live-head">
              <span>JALANTARA LIVE</span>
              <span>Banjarbaru</span>
            </div>
            <div className="landing-live-map">
              <div className="landing-route route-a" />
              <div className="landing-route route-b" />
              <div className="landing-route route-c" />
              <span className="landing-pin pin-a" />
              <span className="landing-pin pin-b" />
              <span className="landing-pin pin-c" />
              <div className="landing-live-card">
                <span>STATUS PUBLIK</span>
                <strong>Kerusakan terdokumentasi</strong>
                <small>Lokasi · Bukti · Tindak lanjut</small>
              </div>
            </div>
          </div>
        </div>
        <a className="landing-scroll" href="#masalah">Gulir untuk memahami</a>
      </section>

      <section className="landing-problem" id="masalah">
        <div className="landing-section-inner">
          <div className="landing-section-heading">
            <p className="landing-kicker dark">Masalah yang sering terulang</p>
            <h2>Laporan jalan rusak sering berhenti di percakapan.</h2>
          </div>
          <div className="landing-problem-grid">
            <article>
              <span>01</span>
              <h3>Lokasi tidak jelas</h3>
              <p>Pesan teks tanpa pin lokasi sulit divalidasi dan diserahkan kepada petugas.</p>
            </article>
            <article>
              <span>02</span>
              <h3>Tindak lanjut tidak terlihat</h3>
              <p>Warga tidak tahu apakah laporan diterima, dijadwalkan, atau sedang ditangani.</p>
            </article>
            <article>
              <span>03</span>
              <h3>Data tersebar</h3>
              <p>Bukti, status, jadwal, dan hasil perbaikan tidak berada dalam satu catatan.</p>
            </article>
          </div>
        </div>
      </section>

      <section className="landing-workflow" id="cara-kerja">
        <div className="landing-section-inner">
          <div className="landing-section-heading light">
            <p className="landing-kicker">Satu alur yang dapat dilacak</p>
            <h2>Dari titik kerusakan sampai laporan selesai.</h2>
          </div>
          <div className="landing-workflow-grid">
            {[
              ["01", "Lapor", "Pilih lokasi, unggah bukti, dan jelaskan tingkat kerusakan."],
              ["02", "Tinjau", "Petugas memeriksa laporan dan menentukan tindak lanjut."],
              ["03", "Perbaiki", "Jadwal serta perkembangan perbaikan dicatat."],
              ["04", "Selesai", "Foto hasil dan status akhir dapat dilihat publik."],
            ].map(([number, title, copy]) => (
              <article key={number}>
                <span>{number}</span>
                <h3>{title}</h3>
                <p>{copy}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="landing-map-section" id="peta">
        <Suspense fallback={<div className="landing-map-loading">Memuat peta laporan publik...</div>}>
          <PublicMapSection />
        </Suspense>
      </section>

      <section className="landing-roles" id="peran">
        <div className="landing-section-inner landing-roles-grid">
          <div>
            <p className="landing-kicker dark">Dibangun untuk dua peran</p>
            <h2>Satu ruang kerja, tanggung jawab yang jelas.</h2>
          </div>
          <div className="landing-role-list">
            <article>
              <span>Warga</span>
              <p>Membuat laporan, melampirkan foto, dan memantau status tindak lanjut.</p>
            </article>
            <article>
              <span>Petugas</span>
              <p>Meninjau laporan, menjadwalkan pekerjaan, memperbarui progres, dan menutup laporan.</p>
            </article>
          </div>
        </div>
      </section>

      <section className="landing-final">
        <div className="landing-section-inner landing-final-inner">
          <p className="landing-kicker">Bersama menjaga jalan</p>
          <h2>Setiap kerusakan layak dilihat dan ditindaklanjuti.</h2>
          <div className="landing-actions">
            <Link href="/laporan/baru" className="landing-primary">Laporkan sekarang</Link>
            <Link href="/masuk" className="landing-secondary">Masuk sebagai petugas</Link>
          </div>
        </div>
      </section>
      <footer className="landing-footer">
        <div className="landing-section-inner">
          <p>JALANTARA · Pantau jalan & perbaikan</p>
          <nav aria-label="Footer">
            <Link href="/privasi">Privasi</Link>
            <Link href="/dukungan">Dukungan</Link>
            <Link href="/masuk">Masuk</Link>
          </nav>
        </div>
      </footer>
    </main>
  );
}

async function PublicMapSection() {
  await connection();
  let loaded: {
    reports: Awaited<ReturnType<typeof listPublicReports>>;
    regionNames: string[];
  } | null = null;

  try {
    const [publicReports, regions] = await Promise.all([listPublicReports(), listRegions()]);
    loaded = {
      reports: publicReports,
      regionNames: regions.map((region) => region.name),
    };
  } catch {
    loaded = null;
  }

  if (!loaded) {
    return (
      <div className="landing-map-loading" role="status">
        Data peta publik sedang tidak tersedia sementara. Silakan muat ulang beberapa saat lagi.
      </div>
    );
  }

  return <PublicMapLoader reports={loaded.reports} regionNames={loaded.regionNames} />;
}
