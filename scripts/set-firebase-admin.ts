import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
import { applicationDefault, cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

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
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email) throw new Error("Gunakan: npm run firebase:set-admin -- admin@example.com");

  const auth = getAuth(getAdminApp());
  const user = await auth.getUserByEmail(email);
  await auth.setCustomUserClaims(user.uid, { admin: true });
  console.log(`Admin claim ditetapkan untuk ${email}. Pengguna perlu keluar dan masuk kembali.`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
