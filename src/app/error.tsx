"use client";

import Link from "next/link";

export default function AppError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main id="main-content" tabIndex={-1} className="fallback-page">
      <div className="fallback-card">
        <p className="fallback-code">Gangguan sementara</p>
        <h1>Halaman tidak dapat dimuat</h1>
        <p>Sistem mengalami kendala saat memproses permintaan ini. Coba muat ulang halaman.</p>
        <div className="fallback-actions">
          <button type="button" onClick={reset} className="btn-primary">
            Muat ulang
          </button>
          <Link href="/" className="btn-secondary">
            Kembali ke beranda
          </Link>
        </div>
      </div>
    </main>
  );
}
