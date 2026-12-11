"use client";

import Link from "next/link";

export default function AppError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="fallback-page">
      <div className="fallback-card">
        <p className="fallback-code">Gangguan</p>
        <h1>Halaman tidak dapat dimuat</h1>
        <p>Sistem mengalami gangguan sementara. Coba muat ulang halaman sebelum melanjutkan.</p>
        <div className="fallback-actions">
          <button type="button" onClick={reset}>Muat ulang</button>
          <Link href="/">Kembali ke beranda</Link>
        </div>
      </div>
    </main>
  );
}
