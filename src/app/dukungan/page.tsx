import AppHeader from "@/components/AppHeader";
import Link from "next/link";

export default function SupportPage() {
  return (
    <main className="report-page">
      <AppHeader />
      <section className="report-page-inner">
        <Link href="/" className="report-page-back">← Kembali ke peta</Link>
        <div className="support-grid">
          <div>
            <p className="section-kicker">Bantuan Jalantara</p>
            <h1>Dukungan dan pengaduan</h1>
            <p>Gunakan jalur resmi berikut untuk mendapatkan bantuan terkait akun, laporan, atau data pribadi.</p>
          </div>
          <article className="support-card">
            <span>Kanal dukungan</span>
            <h2>Hubungi pengelola pilot</h2>
            <p>Email, WhatsApp, jam layanan, dan kontak PIC belum dipasang. Pengelola wajib mengisi data ini sebelum aplikasi dipublikasikan luas.</p>
            <Link href="/laporan/baru" className="primary-action page-heading-action">Laporkan melalui aplikasi</Link>
          </article>
          <article className="support-card">
            <span>Permintaan data</span>
            <h2>Privasi dan penghapusan</h2>
            <p>Untuk koreksi atau penghapusan data, siapkan nama akun, email, dan ID laporan agar permintaan dapat diverifikasi.</p>
            <Link href="/privasi" className="primary-action page-heading-action">Baca kebijakan privasi</Link>
          </article>
        </div>
      </section>
    </main>
  );
}
