import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "404 Tidak Ditemukan",
};

export default function NotFoundPage() {
  return (
    <main id="main-content" tabIndex={-1} className="fallback-page">
      <div className="fallback-card">
        <p className="fallback-code mono-data">404</p>
        <h1>Halaman tidak ditemukan</h1>
        <p>Alamat atau laporan yang Anda buka tidak tersedia atau sudah dihapus.</p>
        <div className="fallback-actions">
          <Link href="/" className="btn-primary">
            Kembali ke beranda
          </Link>
        </div>
      </div>
    </main>
  );
}
