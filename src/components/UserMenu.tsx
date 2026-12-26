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

export default function UserMenu() {
  const router = useRouter();
  const [session, setSession] = useState<SessionInfo | null>(null);
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/session", { cache: "no-store" })
      .then((response) => response.json())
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
    if (!open) return;
    function closeOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function closeEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }
    document.addEventListener("mousedown", closeOutside);
    document.addEventListener("keydown", closeEscape);
    return () => {
      document.removeEventListener("mousedown", closeOutside);
      document.removeEventListener("keydown", closeEscape);
    };
  }, [open]);

  async function logout() {
    setOpen(false);
    const auth = getFirebaseAuth();
    await Promise.allSettled([
      auth ? signOut(auth) : Promise.resolve(),
      fetch("/api/auth/session/logout", { method: "POST" }),
    ]);
    setSession({ authenticated: false });
    router.replace("/");
    router.refresh();
  }

  if (!session) {
    return (
      <span
        className="header-login header-login-loading"
        role="status"
        aria-label="Memeriksa sesi"
      />
    );
  }
  if (!session.authenticated) {
    return (
      <Link href="/masuk" className="header-login">
        Masuk
      </Link>
    );
  }

  const label = session.name?.trim() || session.email?.trim() || "Pengguna";
  const initial = label.charAt(0).toUpperCase();
  const dashboardHref = session.role === "ADMIN" ? "/admin/laporan" : "/akun/laporan";

  return (
    <div className="user-menu" ref={menuRef}>
      <button
        ref={triggerRef}
        type="button"
        className="user-menu-trigger"
        aria-expanded={open}
        aria-controls="user-account-popover"
        aria-label={`Menu akun ${label}`}
        onClick={() => setOpen((current) => !current)}
      >
        <span className="user-avatar" aria-hidden="true">
          {initial}
        </span>
        <span className="user-menu-name">
          <small>{session.role === "ADMIN" ? "Petugas" : "Warga"}</small>
          <strong>{label}</strong>
        </span>
        <svg viewBox="0 0 16 16" fill="none" className="user-menu-chevron" aria-hidden="true">
          <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open && (
        <div id="user-account-popover" className="user-menu-popover">
          <div className="user-menu-summary">
            <strong>{label}</strong>
            {session.email && <span>{session.email}</span>}
          </div>
          <Link
            href={dashboardHref}
            onClick={() => setOpen(false)}
            className="user-menu-link"
          >
            {session.role === "ADMIN" ? "Antrean petugas" : "Laporan saya"}
          </Link>
          {session.role === "ADMIN" ? (
            <Link
              href="/admin/rekap"
              onClick={() => setOpen(false)}
              className="user-menu-link"
            >
              Rekap wilayah
            </Link>
          ) : (
            <Link
              href="/laporan/baru"
              onClick={() => setOpen(false)}
              className="user-menu-link"
            >
              Buat laporan baru
            </Link>
          )}
          <button type="button" onClick={() => void logout()} className="user-menu-logout">
            Keluar
          </button>
        </div>
      )}
    </div>
  );
}
