"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

const NAV_ITEMS = [
  { href: "/", label: "Beranda", match: (p: string) => p === "/" },
  { href: "/#peta", label: "Peta publik", match: (p: string) => p.startsWith("/laporan/") && p !== "/laporan/baru" },
  { href: "/laporan/baru", label: "Buat laporan", match: (p: string) => p === "/laporan/baru" },
  { href: "/akun/laporan", label: "Laporan saya", match: (p: string) => p.startsWith("/akun") },
];

export default function PublicNav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <>
      <nav className="site-nav" aria-label="Navigasi utama">
        {NAV_ITEMS.map((item) => {
          const current = item.match(pathname);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={current ? "page" : undefined}
              className="site-nav-link"
            >
              {item.label}
            </Link>
          );
        })}
      </nav>

      <button
        ref={triggerRef}
        type="button"
        className="mobile-menu-trigger"
        aria-expanded={open}
        aria-controls="mobile-nav-drawer"
        onClick={() => setOpen((prev) => !prev)}
      >
        <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="mobile-menu-icon">
          {open ? (
            <path d="M5 5l10 10M15 5 5 15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          ) : (
            <path d="M3 5h14M3 10h14M3 15h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          )}
        </svg>
        <span>{open ? "Tutup" : "Menu"}</span>
      </button>

      {open && (
        <div
          id="mobile-nav-drawer"
          className="mobile-nav-drawer"
          aria-label="Navigasi mobile"
        >
          <nav className="mobile-nav-list">
            {NAV_ITEMS.map((item) => {
              const current = item.match(pathname);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={current ? "page" : undefined}
                  onClick={() => setOpen(false)}
                  className="mobile-nav-link"
                >
                  {item.label}
                </Link>
              );
            })}
            <Link
              href="/dukungan"
              onClick={() => setOpen(false)}
              className="mobile-nav-link"
            >
              Dukungan
            </Link>
            <Link
              href="/privasi"
              onClick={() => setOpen(false)}
              className="mobile-nav-link"
            >
              Privasi
            </Link>
          </nav>
        </div>
      )}
    </>
  );
}
