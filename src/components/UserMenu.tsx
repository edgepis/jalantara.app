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
    function closeOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setOpen(false);
    }
    function closeEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", closeOutside);
    document.addEventListener("keydown", closeEscape);
    return () => {
      document.removeEventListener("mousedown", closeOutside);
      document.removeEventListener("keydown", closeEscape);
    };
  }, []);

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

  if (!session) return <span className="header-login header-login-loading" aria-label="Memeriksa sesi" />;
  if (!session.authenticated) {
    return <Link href="/masuk" className="header-login">Masuk</Link>;
  }

  const label = session.name?.trim() || session.email?.trim() || "Pengguna";
  const initial = label.charAt(0).toUpperCase();
  const dashboardHref = session.role === "ADMIN" ? "/admin/laporan" : "/akun/laporan";

  return (
    <div className="user-menu" ref={menuRef}>
      <button
        type="button"
        className="user-menu-trigger"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((current) => !current)}
      >
        <span className="user-avatar" aria-hidden="true">{initial}</span>
        <span className="user-menu-name">
          <small>Akun</small>
          <strong>{label}</strong>
        </span>
        <span className="user-menu-chevron" aria-hidden="true">⌄</span>
      </button>
      {open && (
        <div className="user-menu-popover" role="menu">
          <div className="user-menu-summary">
            <strong>{label}</strong>
            {session.email && <span>{session.email}</span>}
          </div>
          <Link href={dashboardHref} role="menuitem" className="user-menu-link">
            {session.role === "ADMIN" ? "Dashboard petugas" : "Laporan saya"}
          </Link>
          <button type="button" role="menuitem" onClick={logout} className="user-menu-logout">
            Keluar
          </button>
        </div>
      )}
    </div>
  );
}
