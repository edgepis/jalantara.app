import "server-only";
import { getSupabaseAdmin, isSupabaseAdminConfigured } from "@/lib/supabase-admin";
import { ALLOWED_IMAGE_TYPES, MAX_IMAGE_SIZE_BYTES } from "@/lib/report-rules";

export type VerifiedMedia = {
  objectKey: string;
  contentType: string;
  size: number;
};

export function getStorageBucket() {
  return process.env.SUPABASE_STORAGE_BUCKET || "jalantara-media";
}

export async function verifyStoredImage(
  objectKey: string,
  expectedPrefix: string,
  attempts = 3,
): Promise<{ ok: true; media: VerifiedMedia } | { ok: false; status: number; error: string }> {
  if (!objectKey || !objectKey.startsWith(expectedPrefix) || objectKey.includes("..")) {
    return { ok: false, status: 400, error: "Referensi foto tidak valid." };
  }
  if (!isSupabaseAdminConfigured()) {
    return { ok: false, status: 503, error: "Supabase Storage belum dikonfigurasi." };
  }
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return { ok: false, status: 503, error: "Supabase Admin tidak tersedia." };
  }

  const bucket = getStorageBucket();
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const { data, error } = await supabase.storage.from(bucket).info(objectKey);
    if (!error && data) {
      const metadata = data.metadata as { mimetype?: unknown; size?: unknown } | undefined;
      const contentType = typeof metadata?.mimetype === "string" ? metadata.mimetype : "";
      const size = Number(metadata?.size || 0);
      if (
        ALLOWED_IMAGE_TYPES.has(contentType) &&
        Number.isFinite(size) &&
        size > 0 &&
        size <= MAX_IMAGE_SIZE_BYTES
      ) {
        return { ok: true, media: { objectKey, contentType, size } };
      }
      return {
        ok: false,
        status: 400,
        error: "Foto harus berformat JPG/PNG/WebP dengan ukuran maksimal 5 MB.",
      };
    }
    if (attempt < attempts - 1) {
      await new Promise((resolve) => setTimeout(resolve, 400));
    }
  }

  return {
    ok: false,
    status: 400,
    error: "Foto belum tersimpan dengan benar. Unggah ulang foto lalu coba lagi.",
  };
}

export async function deleteStoredObjects(objectKeys: string[]) {
  const uniqueKeys = Array.from(new Set(objectKeys.filter(Boolean)));
  if (uniqueKeys.length === 0) return;
  if (!isSupabaseAdminConfigured()) return;
  const supabase = getSupabaseAdmin();
  if (!supabase) return;

  try {
    await supabase.storage.from(getStorageBucket()).remove(uniqueKeys);
  } catch {
    // Best-effort cleanup so committed Firestore transactions do not fail on storage cleanup errors.
  }
}
