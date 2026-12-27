"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { signOut } from "firebase/auth";
import { getFirebaseAuth } from "@/lib/firebase-client";

type SessionInfo = {
  authenticated: boolean;
  name?: string;
  email?: string;
  role?: "REPORTER" | "ADMIN";
};

export default function MonolithHeader() {
  const router = useRouter();
  const header = useRef<HTMLElement>(null);

  useEffect(() => {
    function updateHeader() {
      header.current?.classList.toggle("solid", window.scrollY > 48);
    }
    updateHeader();
    window.addEventListener("scroll", updateHeader, { passive: true });
    return () => window.removeEventListener("scroll", updateHeader);
  }, []);
  const [session, setSession] = useState<SessionInfo | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/session", { cache: "no-store" })
      .then((res) => res.json())
      .then((data: SessionInfo) => {
        if (active) setSession(data);
      })
      .catch(() => {
        if (active) setSession({ authenticated: false });
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenuOpen(false);
        triggerRef.current?.focus();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  async function handleLogout() {
    setMenuOpen(false);
    const auth = getFirebaseAuth();
    await Promise.allSettled([
      auth ? signOut(auth) : Promise.resolve(),
      fetch("/api/auth/session/logout", { method: "POST" }),
    ]);
    setSession({ authenticated: false });
    router.replace("/");
    router.refresh();
  }

  const isAdmin = session?.authenticated && session.role === "ADMIN";
  const isReporter = session?.authenticated && session.role !== "ADMIN";
  const accountHref = isAdmin ? "/admin/laporan" : isReporter ? "/akun/laporan" : "/masuk";
  const accountLabel = isAdmin ? "Antrean" : isReporter ? "Laporan saya" : "Masuk";

  return (
    <header ref={header} className="mono-header">
      <div className="mono-header-inner">
        <Link href="/" className="mono-brand" aria-label="Beranda Jalantara">
          <span className="mono-brand-dot" aria-hidden="true" />
          <strong translate="no">Jalantara</strong>
        </Link>

        <nav className="mono-nav" aria-label="Navigasi utama">
          <a href="#peta" className="mono-nav-link">Peta laporan</a>
          <a href="#cara" className="mono-nav-link">Cara melapor</a>
          <a href="#bukti" className="mono-nav-link">Hasil perbaikan</a>
          <Link href={accountHref} className="mono-nav-link">
            {accountLabel}
          </Link>
        </nav>

        <div className="mono-header-actions">
          <button
            ref={triggerRef}
            type="button"
            className="mono-mobile-trigger"
            aria-expanded={menuOpen}
            aria-controls="mono-mobile-drawer"
            aria-label={menuOpen ? "Tutup menu navigasi" : "Buka menu navigasi"}
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            <svg
              viewBox="0 0 24 24"
              width="18"
              height="18"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              {menuOpen ? (
                <path d="M6 6l12 12M18 6L6 18" />
              ) : (
                <path d="M4 7h16M4 12h16M4 17h16" />
              )}
            </svg>
            <span>Menu</span>
          </button>

          <Link href="/laporan/baru" className="mono-header-cta" onClick={() => setMenuOpen(false)}>
            Lapor
          </Link>
        </div>
      </div>

      {menuOpen && (
        <nav
          id="mono-mobile-drawer"
          className="mono-mobile-drawer"
          aria-label="Navigasi seluler"
        >
          <a href="#cara" onClick={() => setMenuOpen(false)}>Cara melapor</a>
          <a href="#bukti" onClick={() => setMenuOpen(false)}>
            Sebelum &amp; Sesudah
          </a>
          <a href="#peta" onClick={() => setMenuOpen(false)}>
            Peta Publik
          </a>
          <Link href="/laporan/baru" onClick={() => setMenuOpen(false)}>
            Buat Laporan
          </Link>
          <Link href={accountHref} onClick={() => setMenuOpen(false)}>
            {accountLabel}
          </Link>
          {isAdmin && (
            <Link href="/admin/rekap" onClick={() => setMenuOpen(false)}>
              Rekap Wilayah
            </Link>
          )}
          <div className="mono-mobile-sub">
            <Link href="/privasi" onClick={() => setMenuOpen(false)}>
              Privasi
            </Link>
            <Link href="/dukungan" onClick={() => setMenuOpen(false)}>
              Dukungan
            </Link>
            {session?.authenticated && (
              <button type="button" onClick={() => void handleLogout()}>
                Keluar
              </button>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}
