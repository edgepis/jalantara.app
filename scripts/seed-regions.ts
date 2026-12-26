import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

import { applicationDefault, cert, getApps, initializeApp } from "firebase-admin/app";
import { FieldValue, getFirestore } from "firebase-admin/firestore";

const PILOT_REGIONS = [
  { id: "banjarbaru", name: "Banjarbaru" },
  { id: "kalimantan-selatan", name: "Kalimantan Selatan" },
] as const;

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
  const deactivateOthers = process.argv.includes("--deactivate-others");
  const firestore = getFirestore(getAdminApp());
  const existingSnapshot = await firestore.collection("regions").get();

  const existingByName = new Map(
    existingSnapshot.docs.map((doc) => [String(doc.data().name || "").trim(), doc]),
  );

  const batch = firestore.batch();
  const keptNames = new Set<string>();

  for (const region of PILOT_REGIONS) {
    keptNames.add(region.name);
    const existing = existingByName.get(region.name);
    const targetRef = existing ? existing.ref : firestore.collection("regions").doc(region.id);
    batch.set(
      targetRef,
      {
        name: region.name,
        isActive: true,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );
  }

  let deactivatedCount = 0;
  if (deactivateOthers) {
    for (const doc of existingSnapshot.docs) {
      const name = String(doc.data().name || "").trim();
      if (!keptNames.has(name) && doc.data().isActive !== false) {
        batch.set(doc.ref, { isActive: false, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
        deactivatedCount += 1;
      }
    }
  }

  await batch.commit();
  console.log(
    `Wilayah pilot aktif disiapkan (${PILOT_REGIONS.map((r) => r.name).join(", ")}).` +
      (deactivateOthers ? ` Wilayah lama dinonaktifkan: ${deactivatedCount}.` : ""),
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
