import "server-only";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { getFirebaseAdmin } from "@/lib/firebase-admin";

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  role: "REPORTER" | "ADMIN";
};

export async function clearSession() {
  const store = await cookies();
  store.delete("jalantara_firebase_session");
}

export async function getSession(): Promise<SessionUser | null> {
  await connection();
  const store = await cookies();
  const firebaseToken = store.get("jalantara_firebase_session")?.value;
  if (firebaseToken) {
    const admin = getFirebaseAdmin();
    if (!admin) return null;
    try {
      const decoded = await admin.auth.verifySessionCookie(firebaseToken, true);
      return {
        id: decoded.uid,
        name: decoded.name || decoded.email || "Pengguna",
        email: decoded.email || "",
        role: decoded.admin === true ? "ADMIN" : "REPORTER",
      };
    } catch {
      store.delete("jalantara_firebase_session");
      return null;
    }
  }

  return null;
}
