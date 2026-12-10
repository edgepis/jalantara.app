import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { cookies } from "next/headers";
import { hasSameOrigin } from "@/lib/request-security";

export async function POST(request: NextRequest) {
  if (!hasSameOrigin(request)) {
    return NextResponse.json({ error: "Permintaan lintas origin ditolak." }, { status: 403 });
  }
  const store = await cookies();
  store.delete("jalantara_firebase_session");
  return NextResponse.json({ ok: true });
}
