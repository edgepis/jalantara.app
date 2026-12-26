import { connection } from "next/server";
import Link from "next/link";
import { Suspense } from "react";
import { listPublicReports, listRegions } from "@/lib/firestore-data";
import PublicMapLoader from "@/components/PublicMapLoader";
import AppHeader from "@/components/AppHeader";

export const instant = false;

export default function Home() {
  return (
    <>
      <AppHeader />

      <main id="main-content" tabIndex={-1} className="landing-main">
        <section className="landing-hero" id="beranda">
          <div className="landing-hero-inner">
            <div className="landing-hero-copy">
              <p className="hero-region-tag">Banjarbaru dan Kalimantan Selatan</p>
              <h1>Laporkan jalan rusak, pantau sampai selesai.</h1>
              <p className="landing-lead">
                Tandai titik kerusakan pada peta, unggah foto bukti, dan ikuti setiap keputusan
                petugas hingga jadwal perbaikan serta foto hasil selesai tercatat terbuka.
              </p>
              <div className="landing-actions">
                <Link href="/laporan/baru" className="btn-amber">
                  Laporkan kerusakan
                </Link>
                <a href="#peta" className="landing-cta-secondary">
                  Lihat peta publik
                </a>
              </div>
            </div>

            <Suspense
              fallback={
                <div className="hero-network-panel" role="status" aria-live="polite">
                  <div className="hero-panel-head">
                    <h2>Status peta publik</h2>
                    <span>Memuat data…</span>
                  </div>
                  <p className="hero-panel-note">
                    Mengambil ringkasan titik laporan terverifikasi dari basis data.
                  </p>
                </div>
              }
            >
              <HeroNetworkSummary />
            </Suspense>
          </div>
        </section>

        <section className="landing-map-section" id="peta" aria-label="Peta laporan jalan publik">
          <Suspense
            fallback={
              <div className="landing-map-loading" role="status" aria-live="polite">
                Memuat peta laporan publik…
              </div>
            }
          >
            <PublicMapSection />
          </Suspense>
        </section>

        <section className="landing-section landing-workflow" id="cara-kerja">
          <div className="landing-section-inner">
            <div className="landing-section-head">
              <h2>Empat tahap dari laporan masuk sampai selesai</h2>
              <p>
                Setiap perubahan status dicatat beserta tanggal dan bukti agar warga dan petugas
                melihat informasi yang sama.
              </p>
            </div>
            <ol className="workflow-steps">
              {[
                [
                  "01",
                  "Lapor dengan lokasi dan foto",
                  "Tentukan pin di peta, pilih wilayah, tuliskan patokan jalan, dan unggah 1 sampai 3 foto kerusakan.",
                ],
                [
                  "02",
                  "Verifikasi petugas",
                  "Petugas memeriksa kelayakan laporan dan tingkat kerusakan. Jika ditolak, alasan ditampilkan agar bisa diperbaiki.",
                ],
                [
                  "03",
                  "Jadwal dan perbaikan",
                  "Laporan yang diterima masuk peta publik, lalu petugas mencatat jadwal kerja dan foto sebelum perbaikan.",
                ],
                [
                  "04",
                  "Penutupan dengan bukti hasil",
                  "Setelah selesai, foto hasil perbaikan dan status akhir dapat dilihat di ringkasan publik.",
                ],
              ].map(([number, title, copy]) => (
                <li key={number} className="workflow-step">
                  <span className="workflow-step-num mono-data">{number}</span>
                  <h3>{title}</h3>
                  <p>{copy}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="landing-section landing-roles" id="peran">
          <div className="landing-section-inner landing-roles-grid">
            <div className="landing-section-head">
              <h2>Dibangun untuk warga dan petugas lapangan</h2>
              <p>
                Identitas pelapor dan foto laporan awal dijaga privat. Publik hanya melihat lokasi
                terverifikasi, status penanganan, jadwal, dan foto hasil setelah selesai.
              </p>
            </div>
            <div className="roles-list">
              <article className="role-item">
                <h3>Untuk warga</h3>
                <p>
                  Kirim laporan langsung dari ponsel, pantau riwayat status pada akun sendiri, dan
                  perbaiki laporan yang ditolak tanpa perlu membuat laporan baru dari nol.
                </p>
              </article>
              <article className="role-item">
                <h3>Untuk petugas</h3>
                <p>
                  Saring antrean berdasarkan status dan wilayah, catat keputusan peninjauan,
                  perbarui progres beserta foto sebelum dan sesudah, lalu unduh rekap CSV kapan saja.
                </p>
              </article>
            </div>
          </div>
        </section>

        <section className="landing-section landing-final">
          <div className="landing-section-inner landing-final-inner">
            <div>
              <h2>Temukan kerusakan jalan di sekitar Anda?</h2>
              <p>
                Buat akun warga untuk melapor dalam hitungan menit, atau masuk sebagai petugas untuk
                mengelola antrean wilayah.
              </p>
            </div>
            <div className="landing-actions">
              <Link href="/laporan/baru" className="btn-amber">
                Buat laporan sekarang
              </Link>
              <Link href="/masuk" className="landing-cta-secondary">
                Masuk ke akun
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="site-footer-inner">
          <p>
            <span translate="no">JALANTARA</span>, layanan pelaporan dan pemantauan perbaikan jalan.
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

async function HeroNetworkSummary() {
  await connection();
  let data: {
    total: number;
    active: number;
    completed: number;
    regionNames: string[];
  } | null = null;

  try {
    const [reports, regions] = await Promise.all([listPublicReports(), listRegions()]);
    data = {
      total: reports.length,
      active: reports.filter((item) => item.status !== "COMPLETED").length,
      completed: reports.filter((item) => item.status === "COMPLETED").length,
      regionNames: regions.map((region) => region.name),
    };
  } catch {
    data = null;
  }

  if (!data) {
    return (
      <aside className="hero-network-panel" aria-label="Ringkasan peta publik">
        <div className="hero-panel-head">
          <h2>Status peta publik</h2>
          <span>Mode luring sementara</span>
        </div>
        <p className="hero-panel-note">
          Ringkasan data publik belum dapat dimuat saat ini. Anda tetap dapat membaca alur layanan
          atau mencoba memuat ulang halaman.
        </p>
      </aside>
    );
  }

  return (
    <aside className="hero-network-panel" aria-label="Ringkasan data peta publik">
      <div className="hero-panel-head">
        <h2>Data publik terverifikasi</h2>
        <span>Pembaruan langsung</span>
      </div>
      <dl className="hero-metrics-grid">
        <div className="hero-metric">
          <dt>Terverifikasi</dt>
          <dd className="mono-data">{data.total}</dd>
        </div>
        <div className="hero-metric hero-metric-accent">
          <dt>Ditangani</dt>
          <dd className="mono-data">{data.active}</dd>
        </div>
        <div className="hero-metric">
          <dt>Selesai</dt>
          <dd className="mono-data">{data.completed}</dd>
        </div>
      </dl>
      <div className="hero-panel-regions">
        <span>
          Wilayah aktif:{" "}
          <strong>
            {data.regionNames.length > 0 ? data.regionNames.join(", ") : "Belum dikonfigurasi"}
          </strong>
        </span>
      </div>
      <p className="hero-panel-note">
        {data.total > 0
          ? "Klik titik pada peta di bawah untuk melihat ringkasan non-pribadi dan status penanganannya."
          : "Belum ada laporan terverifikasi di peta publik. Jadilah warga pertama yang melaporkan titik kerusakan jalan."}
      </p>
    </aside>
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
      <div className="landing-map-loading" role="status" aria-live="polite">
        Data peta publik sedang tidak tersedia sementara. Muat ulang halaman beberapa saat lagi.
      </div>
    );
  }

  return <PublicMapLoader reports={loaded.reports} regionNames={loaded.regionNames} />;
}
