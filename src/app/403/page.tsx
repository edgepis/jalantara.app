import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "403 Akses Ditolak",
};

export default function ForbiddenPage() {
  return (
    <main id="main-content" tabIndex={-1} className="fallback-page">
      <div className="fallback-card">
        <p className="fallback-code mono-data">403</p>
        <h1>Akses ditolak</h1>
        <p>Akun Anda tidak memiliki izin untuk membuka halaman ini.</p>
        <div className="fallback-actions">
          <Link href="/" className="btn-primary">
            Kembali ke beranda
          </Link>
        </div>
      </div>
    </main>
  );
}
