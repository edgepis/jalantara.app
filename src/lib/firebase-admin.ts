import "server-only";
import { applicationDefault, cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

export function isFirebaseAdminConfigured() {
  return Boolean(
    process.env.FIREBASE_ADMIN_CREDENTIALS ||
      process.env.GOOGLE_APPLICATION_CREDENTIALS ||
      process.env.FIREBASE_PROJECT_ID,
  );
}

export function getFirebaseAdmin() {
  if (!isFirebaseAdminConfigured()) return null;

  const app =
    getApps()[0] ||
    initializeApp(
      process.env.FIREBASE_ADMIN_CREDENTIALS
        ? { credential: cert(JSON.parse(process.env.FIREBASE_ADMIN_CREDENTIALS)) }
        : { credential: applicationDefault(), projectId: process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID },
    );

  return { auth: getAuth(app), firestore: getFirestore(app) };
}
