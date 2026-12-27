"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

type Role = "ADMIN" | "REPORTER" | null;

const LandingSession = createContext<{ role: Role; clear: () => void }>({
  role: null,
  clear: () => {},
});

export function LandingSessionProvider({ children }: { children: ReactNode }) {
  const [role, setRole] = useState<Role>(null);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/auth/session", { cache: "no-store", signal: controller.signal })
      .then((response) => response.json())
      .then((session) => {
        if (session.authenticated && !controller.signal.aborted) {
          setRole(session.role === "ADMIN" ? "ADMIN" : "REPORTER");
        }
      })
      .catch(() => {
        // The public page is usable as a guest if the session endpoint is offline.
      });
    return () => controller.abort();
  }, []);

  return (
    <LandingSession.Provider value={{ role, clear: () => setRole(null) }}>
      {children}
    </LandingSession.Provider>
  );
}

export function useLandingAccount() {
  const { role, clear } = useContext(LandingSession);
  const isAdmin = role === "ADMIN";
  return {
    clear,
    isAdmin,
    authenticated: !!role,
    accountHref: isAdmin ? "/admin/laporan" : role ? "/akun/laporan" : "/masuk",
    accountLabel: isAdmin ? "Antrean" : role ? "Laporan saya" : "Masuk",
    actionHref: isAdmin ? "/admin/laporan" : "/laporan/baru",
    actionLabel: isAdmin ? "Buka antrean" : "Buat laporan",
  };
}
