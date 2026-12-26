import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

import { applicationDefault, cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { createClient } from "@supabase/supabase-js";

function getAdminApp() {
  if (getApps().length) return getApps()[0];
  if (process.env.FIREBASE_ADMIN_CREDENTIALS) {
    return initializeApp({ credential: cert(JSON.parse(process.env.FIREBASE_ADMIN_CREDENTIALS)) });
  }
  if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    return initializeApp({ credential: applicationDefault() });
  }
  throw new Error("FIREBASE_ADMIN_CREDENTIALS atau GOOGLE_APPLICATION_CREDENTIALS belum ditambahkan.");
}

async function main() {
  const reportId = process.argv[2]?.trim();
  if (!reportId) {
    throw new Error("Gunakan: npm run firebase:delete-report -- <reportId>");
  }

  const firestore = getFirestore(getAdminApp());
  const reportRef = firestore.collection("reports").doc(reportId);
  const reportSnap = await reportRef.get();
  if (!reportSnap.exists) {
    throw new Error(`Laporan tidak ditemukan: ${reportId}`);
  }

  const [historySnap, progressSnap] = await Promise.all([
    reportRef.collection("status_history").get(),
    reportRef.collection("progress_updates").get(),
  ]);

  const mediaKeys = new Set<string>();
  const data = reportSnap.data()!;
  if (Array.isArray(data.media)) {
    for (const item of data.media as Array<{ objectKey?: unknown }>) {
      if (typeof item?.objectKey === "string" && item.objectKey) mediaKeys.add(item.objectKey);
    }
  }
  for (const doc of progressSnap.docs) {
    const update = doc.data();
    if (typeof update.beforeObjectKey === "string" && update.beforeObjectKey) {
      mediaKeys.add(update.beforeObjectKey);
    }
    if (typeof update.afterObjectKey === "string" && update.afterObjectKey) {
      mediaKeys.add(update.afterObjectKey);
    }
  }

  const refs = [
    ...historySnap.docs.map((doc) => doc.ref),
    ...progressSnap.docs.map((doc) => doc.ref),
    reportRef,
    firestore.collection("public_reports").doc(reportId),
  ];

  for (let offset = 0; offset < refs.length; offset += 400) {
    const batch = firestore.batch();
    for (const ref of refs.slice(offset, offset + 400)) {
      batch.delete(ref);
    }
    await batch.commit();
  }

  const keys = Array.from(mediaKeys);
  const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const bucket = process.env.SUPABASE_STORAGE_BUCKET || "jalantara-media";
  let storageDeleted = 0;
  if (keys.length > 0 && supabaseUrl && supabaseKey) {
    const supabase = createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false } });
    const { error } = await supabase.storage.from(bucket).remove(keys);
    if (error) {
      console.warn(`Peringatan: gagal menghapus sebagian file di Supabase Storage: ${error.message}`);
    } else {
      storageDeleted = keys.length;
    }
  }

  console.log(
    `Laporan ${reportId} dihapus (${historySnap.size} status_history, ${progressSnap.size} progress_updates, ${storageDeleted}/${keys.length} file storage).`,
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
