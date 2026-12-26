import "server-only";
import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getSupabaseAdmin, isSupabaseAdminConfigured } from "@/lib/supabase-admin";
import { getReport } from "@/lib/firestore-data";
import { ALLOWED_IMAGE_TYPES, MAX_IMAGE_SIZE_BYTES } from "@/lib/report-rules";
import { hasSameOrigin } from "@/lib/request-security";
import { checkRateLimit } from "@/lib/rate-limit";

export async function POST(request: NextRequest) {
  if (!hasSameOrigin(request)) {
    return NextResponse.json({ error: "Permintaan lintas origin ditolak." }, { status: 403 });
  }
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Login diperlukan." }, { status: 401 });

  const rate = checkRateLimit(`upload-url:${session.id}`, {
    limit: 30,
    windowMs: 10 * 60 * 1000,
  });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Terlalu banyak permintaan unggah foto. Tunggu beberapa menit lalu coba lagi." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } },
    );
  }

  if (!isSupabaseAdminConfigured()) {
    return NextResponse.json({ error: "Supabase Storage belum dikonfigurasi." }, { status: 503 });
  }

  const body = await request.json().catch(() => null);
  const contentType = typeof body?.contentType === "string" ? body.contentType : "";
  if (!ALLOWED_IMAGE_TYPES.has(contentType)) {
    return NextResponse.json({ error: "Format foto harus JPG, PNG, atau WebP." }, { status: 400 });
  }

  const size = Number(body?.size || 0);
  if (!Number.isFinite(size) || size <= 0 || size > MAX_IMAGE_SIZE_BYTES) {
    return NextResponse.json({ error: "Ukuran foto maksimal 5 MB." }, { status: 400 });
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) return NextResponse.json({ error: "Supabase Admin tidak tersedia." }, { status: 503 });

  const bucket = process.env.SUPABASE_STORAGE_BUCKET || "jalantara-media";
  let objectKey: string;
  if (body?.context === "progress") {
    const reportId = typeof body.reportId === "string" ? body.reportId : "";
    if (session.role !== "ADMIN" || !reportId) {
      return NextResponse.json({ error: "Akses unggah progres ditolak." }, { status: 403 });
    }
    const report = await getReport(reportId);
    if (!report || !["ACCEPTED", "SCHEDULED", "IN_PROGRESS"].includes(report.status)) {
      return NextResponse.json({ error: "Laporan tidak dapat menerima foto progres." }, { status: 404 });
    }
    objectKey = `progress/${reportId}/${session.id}/${crypto.randomUUID()}`;
  } else {
    if (session.role !== "REPORTER") {
      return NextResponse.json({ error: "Hanya pelapor dapat mengunggah bukti laporan." }, { status: 403 });
    }
    objectKey = `reports/${session.id}/${crypto.randomUUID()}`;
  }
  const { data, error } = await supabase.storage.from(bucket).createSignedUploadUrl(objectKey);
  if (error || !data) {
    return NextResponse.json({ error: "Signed upload URL tidak dapat dibuat." }, { status: 502 });
  }

  return NextResponse.json({ bucket, objectKey, signedUrl: data.signedUrl, token: data.token });
}
