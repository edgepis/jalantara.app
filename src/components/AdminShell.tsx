import Link from "next/link";
import type { ReactNode } from "react";
import { logoutAction } from "@/app/actions";
import { BrandMark } from "@/components/AppHeader";

type AdminShellProps = {
  active: "queue" | "summary";
  children: ReactNode;
};

export default function AdminShell({ active, children }: AdminShellProps) {
  return (
    <div className="admin-shell">
      <aside className="admin-sidebar" aria-label="Sidebar petugas">
        <div className="admin-sidebar-brand">
          <Link href="/" className="brand" aria-label="Beranda Jalantara">
            <BrandMark />
            <span className="brand-copy">
              <strong translate="no">JALANTARA</strong>
              <small>Ruang Petugas</small>
            </span>
          </Link>
        </div>

        <nav className="admin-nav" aria-label="Navigasi petugas">
          <p className="admin-nav-group">Operasional</p>
          <Link
            href="/admin/laporan"
            aria-current={active === "queue" ? "page" : undefined}
            className="admin-nav-link"
          >
            Antrean laporan
          </Link>
          <Link
            href="/admin/rekap"
            aria-current={active === "summary" ? "page" : undefined}
            className="admin-nav-link"
          >
            Rekap wilayah
          </Link>

          <p className="admin-nav-group">Publik</p>
          <Link href="/#peta" className="admin-nav-link">
            Peta publik
          </Link>
        </nav>

        <div className="admin-sidebar-footer">
          <form action={logoutAction}>
            <button type="submit" className="admin-logout-btn">
              Keluar akun
            </button>
          </form>
        </div>
      </aside>

      <div className="admin-mobile-bar">
        <header className="admin-mobile-top">
          <Link href="/" className="brand" aria-label="Beranda Jalantara">
            <BrandMark />
            <span className="brand-copy">
              <strong translate="no">JALANTARA</strong>
              <small>Ruang Petugas</small>
            </span>
          </Link>
          <form action={logoutAction}>
            <button type="submit" className="admin-mobile-logout">
              Keluar
            </button>
          </form>
        </header>
        <nav className="admin-mobile-nav" aria-label="Navigasi petugas mobile">
          <Link
            href="/admin/laporan"
            aria-current={active === "queue" ? "page" : undefined}
            className="admin-mobile-link"
          >
            Antrean laporan
          </Link>
          <Link
            href="/admin/rekap"
            aria-current={active === "summary" ? "page" : undefined}
            className="admin-mobile-link"
          >
            Rekap wilayah
          </Link>
          <Link href="/#peta" className="admin-mobile-link">
            Peta publik
          </Link>
        </nav>
      </div>

      <main id="main-content" tabIndex={-1} className="admin-content">
        {children}
      </main>
    </div>
  );
}
