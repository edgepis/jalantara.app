import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "500 Terjadi Gangguan",
};

export default function SystemErrorPage() {
  return (
    <main id="main-content" tabIndex={-1} className="fallback-page">
      <div className="fallback-card">
        <p className="fallback-code mono-data">500</p>
        <h1>Terjadi gangguan sistem</h1>
        <p>Muat ulang halaman atau coba lagi beberapa saat lagi.</p>
        <div className="fallback-actions">
          <Link href="/" className="btn-primary">
            Kembali ke beranda
          </Link>
        </div>
      </div>
    </main>
  );
}
