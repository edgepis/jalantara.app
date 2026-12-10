import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

import Database from "better-sqlite3";
import path from "node:path";
import { applicationDefault, cert, getApps, initializeApp } from "firebase-admin/app";
import { FieldValue, getFirestore, Timestamp } from "firebase-admin/firestore";

type MigrationOperation = (batch: FirebaseFirestore.WriteBatch) => void;

function getFirestoreClient() {
  if (!getApps().length) {
    if (process.env.FIREBASE_ADMIN_CREDENTIALS) {
      initializeApp({ credential: cert(JSON.parse(process.env.FIREBASE_ADMIN_CREDENTIALS)) });
    } else if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
      initializeApp({ credential: applicationDefault() });
    } else {
      throw new Error("FIREBASE_ADMIN_CREDENTIALS atau GOOGLE_APPLICATION_CREDENTIALS belum ditambahkan.");
    }
  }
  return getFirestore();
}

function timestamp(value: string | null | undefined) {
  const date = value ? new Date(`${value.replace(" ", "T")}Z`) : new Date();
  return Timestamp.fromDate(Number.isNaN(date.getTime()) ? new Date() : date);
}

async function commitOperations(firestore: FirebaseFirestore.Firestore, operations: MigrationOperation[]) {
  let batch = firestore.batch();
  let count = 0;
  for (const operation of operations) {
    operation(batch);
    count += 1;
    if (count === 400) {
      await batch.commit();
      batch = firestore.batch();
      count = 0;
    }
  }
  if (count) await batch.commit();
}

async function main() {
  const databasePath = path.join(process.cwd(), ".data", "jalantara.sqlite");
  const sqlite = new Database(databasePath, { readonly: true });
  const firestore = getFirestoreClient();
  const operations: MigrationOperation[] = [];
  const includeLocalData = process.argv.includes("--include-local-data");

  const regions = sqlite.prepare("SELECT id,name,is_active FROM regions").all() as Array<{ id:string; name:string; is_active:number }>;
  for (const region of regions) {
    operations.push((batch) => {
      batch.set(firestore.collection("regions").doc(region.id), {
        name: region.name,
        isActive: Boolean(region.is_active),
        migratedAt: FieldValue.serverTimestamp(),
      }, { merge: true });
    });
  }

  const reports = includeLocalData
    ? sqlite.prepare(`
        SELECT r.*, rg.name AS region_name
        FROM reports r LEFT JOIN regions rg ON rg.id=r.region_id
      `).all() as Array<{
        id:string; reporter_id:string; region_id:string; region_name:string; latitude:number; longitude:number;
        street_reference:string; description:string; severity:string; status:string; created_at:string; updated_at:string;
      }>
    : [];

  for (const report of reports) {
    const reportRef = firestore.collection("reports").doc(report.id);
    const reportStatus = ["SUBMITTED", "ACCEPTED", "REJECTED", "SCHEDULED", "IN_PROGRESS", "COMPLETED"].includes(report.status)
      ? report.status
      : "SUBMITTED";
    operations.push((batch) => {
      batch.set(reportRef, {
        reporterId: report.reporter_id,
        regionId: report.region_id,
        regionName: report.region_name || "",
        latitude: report.latitude,
        longitude: report.longitude,
        streetReference: report.street_reference,
        description: report.description,
        severity: report.severity,
        status: reportStatus,
        createdAt: timestamp(report.created_at),
        updatedAt: timestamp(report.updated_at),
        media: [],
        migratedDemoData: true,
      }, { merge: true });
    });

    if (["ACCEPTED", "SCHEDULED", "IN_PROGRESS", "COMPLETED"].includes(reportStatus)) {
      operations.push((batch) => {
        batch.set(firestore.collection("public_reports").doc(report.id), {
          latitude: report.latitude,
          longitude: report.longitude,
          regionName: report.region_name || "",
          status: reportStatus,
          publishedAt: timestamp(report.updated_at),
        }, { merge: true });
      });
    }

    const history = sqlite.prepare(`
      SELECT id,from_status,to_status,actor_user_id,reason,created_at
      FROM report_status_history WHERE report_id=? ORDER BY created_at ASC
    `).all(report.id) as Array<{
      id:string; from_status:string|null; to_status:string; actor_user_id:string; reason:string|null; created_at:string;
    }>;
    for (const item of history) {
      operations.push((batch) => {
        batch.set(reportRef.collection("status_history").doc(item.id), {
          fromStatus: item.from_status,
          toStatus: item.to_status,
          actorUserId: item.actor_user_id,
          reason: item.reason,
          createdAt: timestamp(item.created_at),
        }, { merge: true });
      });
    }

    const updates = sqlite.prepare(`
      SELECT id,actor_admin_id,status,schedule_at,note,created_at
      FROM progress_updates WHERE report_id=? ORDER BY created_at ASC
    `).all(report.id) as Array<{
      id:string; actor_admin_id:string; status:string; schedule_at:string|null; note:string|null; created_at:string;
    }>;
    for (const update of updates) {
      operations.push((batch) => {
        batch.set(reportRef.collection("progress_updates").doc(update.id), {
          actorAdminId: update.actor_admin_id,
          status: update.status,
          scheduleAt: update.schedule_at,
          note: update.note,
          createdAt: timestamp(update.created_at),
        }, { merge: true });
      });
    }
  }

  await commitOperations(firestore, operations);

  const activeRegionNames = new Set(regions.map((region) => region.name));
  const existingRegions = await firestore.collection("regions").get();
  const deactivationBatch = firestore.batch();
  let hasDeactivation = false;
  for (const region of existingRegions.docs) {
    const name = String(region.data().name || "");
    if (name && !activeRegionNames.has(name)) {
      deactivationBatch.set(region.ref, { isActive: false }, { merge: true });
      hasDeactivation = true;
    }
  }
  if (hasDeactivation) await deactivationBatch.commit();

  sqlite.close();
  console.log(
    `Migrated ${regions.length} regions and ${reports.length} reports. ` +
      (includeLocalData ? "Local report data was included. " : "Local report data was not included. ") +
      "Local user accounts and passwords were not copied.",
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
