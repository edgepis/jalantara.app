import Link from "next/link";
import { getSession } from "@/lib/auth";
import { logoutAction } from "@/app/actions";

type Props = {
  variant?: "public" | "admin";
};

function BrandMark({ inverse = false }: { inverse?: boolean }) {
  return (
    <span className={`brand-mark ${inverse ? "brand-mark-inverse" : ""}`} aria-hidden="true">
      <svg viewBox="0 0 48 48" fill="none">
        <path d="M24 5.5c-8.2 0-14.8 6.6-14.8 14.8C9.2 31 24 42.5 24 42.5S38.8 31 38.8 20.3C38.8 12.1 32.2 5.5 24 5.5Z" fill="currentColor" />
        <path d="M24 12.5c-4.5 0-8.1 3.6-8.1 8.1 0 5.9 8.1 12.2 8.1 12.2s8.1-6.3 8.1-12.2c0-4.5-3.6-8.1-8.1-8.1Z" fill="#F9C945" />
        <path d="m24 16.5 5 5.1-5 5.1-5-5.1 5-5.1Z" fill="#183A73" />
      </svg>
    </span>
  );
}

export default async function AppHeader({ variant = "public" }: Props) {
  const session = variant === "public" ? await getSession() : null;

  if (variant === "admin") {
    return (
      <header className="app-sidebar-header">
        <Link href="/" className="brand brand-light" aria-label="Beranda Jalantara">
          <BrandMark inverse />
          <span>
            <strong>JALANTARA</strong>
            <small>Petugas</small>
          </span>
        </Link>
        <form action={logoutAction} className="header-logout-form">
          <button type="submit">Keluar</button>
        </form>
      </header>
    );
  }

  return (
    <header className="public-header">
      <div className="public-header-inner">
        <Link href="/" className="brand" aria-label="Beranda Jalantara">
          <BrandMark />
          <span>
            <strong>JALANTARA</strong>
            <small>Lapor · Pantau · Selesai</small>
          </span>
        </Link>
        <nav className="main-nav" aria-label="Navigasi utama">
          <Link href="/">Beranda</Link>
          <Link href="/#cara-kerja">Cara kerja</Link>
          <Link href="/#peta">Peta laporan</Link>
          <Link href="/akun/laporan">Laporan saya</Link>
        </nav>
        {session ? (
          <div className="header-account-actions">
            <Link href={session.role === "ADMIN" ? "/admin/laporan" : "/akun/laporan"} className="header-account">
              {session.role === "ADMIN" ? "Dashboard" : "Laporan saya"}
            </Link>
            <form action={logoutAction}>
              <button type="submit" className="header-logout">Keluar</button>
            </form>
          </div>
        ) : (
          <Link href="/masuk" className="header-login">Masuk</Link>
        )}
      </div>
    </header>
  );
}
