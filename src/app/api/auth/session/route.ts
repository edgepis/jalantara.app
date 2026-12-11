import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getFirebaseAdmin } from "@/lib/firebase-admin";
import { hasSameOrigin } from "@/lib/request-security";
import { getSession } from "@/lib/auth";

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ authenticated: false }, { status: 200 });
  return NextResponse.json({
    authenticated: true,
    name: session.name,
    email: session.email,
    role: session.role,
  });
}

export async function POST(request: NextRequest) {
  if (!hasSameOrigin(request)) {
    return NextResponse.json({ error: "Permintaan lintas origin ditolak." }, { status: 403 });
  }

  const admin = getFirebaseAdmin();
  if (!admin) return NextResponse.json({ error: "Firebase Admin belum dikonfigurasi." }, { status: 503 });

  const body = await request.json().catch(() => null);
  const idToken = typeof body?.idToken === "string" ? body.idToken : "";
  if (!idToken) return NextResponse.json({ error: "Token tidak ada." }, { status: 400 });

  let decoded;
  try {
    decoded = await admin.auth.verifyIdToken(idToken, true);
  } catch {
    return NextResponse.json({ error: "Token Firebase tidak valid." }, { status: 401 });
  }

  const role = decoded.admin === true ? "ADMIN" : "REPORTER";
  try {
    const [sessionCookie] = await Promise.all([
      admin.auth.createSessionCookie(idToken, { expiresIn: 1000 * 60 * 60 * 24 * 5 }),
      admin.firestore.collection("profiles").doc(decoded.uid).set(
        {
          name: decoded.name || decoded.email || "Pengguna",
          email: decoded.email || "",
          role,
          updatedAt: new Date().toISOString(),
        },
        { merge: true },
      ),
    ]);

    const store = await cookies();
    store.set("jalantara_firebase_session", sessionCookie, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 5,
    });
    return NextResponse.json({ role });
  } catch {
    return NextResponse.json({ error: "Sesi tidak dapat dibuat. Coba lagi." }, { status: 500 });
  }
}
