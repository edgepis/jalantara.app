import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

import { applicationDefault, cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

function getAdminApp() {
  if (getApps().length) return getApps()[0];
  if (process.env.FIREBASE_ADMIN_CREDENTIALS) {
    return initializeApp({ credential: cert(JSON.parse(process.env.FIREBASE_ADMIN_CREDENTIALS)) });
  }
  if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    return initializeApp({ credential: applicationDefault() });
  }
  throw new Error("Firebase Admin credentials belum dikonfigurasi.");
}

async function main() {
  const failures: string[] = [];
  const adminApp = getAdminApp();
  const firestore = getFirestore(adminApp);
  const auth = getAuth(adminApp);

  const regions = await firestore.collection("regions").get();
  const activeRegions = regions.docs
    .filter((region) => region.data().isActive !== false)
    .map((region) => String(region.data().name || ""));
  for (const requiredRegion of ["Banjarbaru", "Kalimantan Selatan"]) {
    if (!activeRegions.includes(requiredRegion)) failures.push(`Wilayah aktif belum ada: ${requiredRegion}`);
  }

  const staleRegions = activeRegions.filter((region) => !["Banjarbaru", "Kalimantan Selatan"].includes(region));
  if (staleRegions.length) failures.push(`Wilayah lama masih aktif: ${staleRegions.join(", ")}`);

  const adminEmail = process.argv[2]?.trim().toLowerCase();
  if (adminEmail) {
    try {
      const admin = await auth.getUserByEmail(adminEmail);
      if (admin.customClaims?.admin !== true) failures.push(`Akun ${adminEmail} belum memiliki claim admin.`);
    } catch {
      failures.push(`Akun admin tidak ditemukan: ${adminEmail}`);
    }
  }

  const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const bucketName = process.env.SUPABASE_STORAGE_BUCKET || "jalantara-media";
  if (!supabaseUrl || !supabaseKey) {
    failures.push("Konfigurasi Supabase Admin belum lengkap.");
  } else {
    const bucketResponse = await fetch(`${supabaseUrl.replace(/\/$/, "")}/storage/v1/bucket/${bucketName}`, {
      headers: {
        apikey: supabaseKey,
        Authorization: `Bearer ${supabaseKey}`,
      },
    });
    if (!bucketResponse.ok) {
      failures.push(`Bucket Supabase tidak dapat diverifikasi (HTTP ${bucketResponse.status}).`);
    } else {
      const bucket = await bucketResponse.json() as { name?: string; public?: boolean };
      if (bucket.public !== false) failures.push("Bucket Supabase jalantara-media tidak privat.");
    }
  }

  const requiredClientConfig = [
    "NEXT_PUBLIC_FIREBASE_API_KEY",
    "NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN",
    "NEXT_PUBLIC_FIREBASE_PROJECT_ID",
    "NEXT_PUBLIC_FIREBASE_APP_ID",
    "NEXT_PUBLIC_SUPABASE_URL",
    "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  ];
  for (const key of requiredClientConfig) {
    if (!process.env[key]) failures.push(`Variabel publik belum ada: ${key}`);
  }

  const warnings: string[] = [];
  if (!process.env.NEXT_PUBLIC_SUPPORT_EMAIL && !process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP) {
    warnings.push("Kontak dukungan (NEXT_PUBLIC_SUPPORT_EMAIL / NEXT_PUBLIC_SUPPORT_WHATSAPP) belum diisi.");
  }

  console.log(JSON.stringify({
    activeRegions,
    firebaseAdminConfigured: true,
    supabaseBucket: bucketName,
    warnings,
    failures,
  }, null, 2));

  if (failures.length) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
