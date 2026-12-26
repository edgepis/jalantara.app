import Link from "next/link";

export default function AppNotFound() {
  return (
    <main id="main-content" tabIndex={-1} className="fallback-page">
      <div className="fallback-card">
        <p className="fallback-code mono-data">404</p>
        <h1>Halaman tidak ditemukan</h1>
        <p>Alamat yang dibuka tidak tersedia atau telah dipindahkan.</p>
        <div className="fallback-actions">
          <Link href="/" className="btn-primary">
            Kembali ke beranda
          </Link>
        </div>
      </div>
    </main>
  );
}
