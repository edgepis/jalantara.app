import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  getAllowedNextProgressStatuses,
  getDefaultNextProgressStatus,
  normalizeProgressStatus,
  normalizeSeverity,
  REPORT_LIMITS,
  validateProgressInput,
  validateReportFields,
  validateReviewInput,
} from "../src/lib/report-rules";

describe("normalizeSeverity & normalizeProgressStatus", () => {
  it("normalizes Indonesian labels and enum keys", () => {
    assert.equal(normalizeSeverity("Ringan"), "LIGHT");
    assert.equal(normalizeSeverity("LIGHT"), "LIGHT");
    assert.equal(normalizeSeverity("Sedang"), "MEDIUM");
    assert.equal(normalizeSeverity("Berat"), "HEAVY");
    assert.equal(normalizeSeverity("INVALID"), null);

    assert.equal(normalizeProgressStatus("Dijadwalkan"), "SCHEDULED");
    assert.equal(normalizeProgressStatus("Dalam Perbaikan"), "IN_PROGRESS");
    assert.equal(normalizeProgressStatus("Selesai"), "COMPLETED");
    assert.equal(normalizeProgressStatus("COMPLETED"), "COMPLETED");
    assert.equal(normalizeProgressStatus("Masuk"), null);
  });
});

describe("validateReportFields", () => {
  const validInput = {
    regionId: "banjarbaru",
    streetReference: "Depan Balai Kota Banjarbaru",
    description: "Lubang dalam berdiameter 1 meter di jalur utama.",
    severity: "HEAVY" as const,
    latitude: -3.442,
    longitude: 114.832,
  };

  it("accepts valid fields", () => {
    assert.equal(validateReportFields(validInput), null);
  });

  it("rejects too short or too long text fields", () => {
    assert.ok(validateReportFields({ ...validInput, streetReference: "ab" }));
    assert.ok(
      validateReportFields({
        ...validInput,
        streetReference: "a".repeat(REPORT_LIMITS.streetReferenceMax + 1),
      }),
    );
    assert.ok(validateReportFields({ ...validInput, description: "pendek" }));
    assert.ok(
      validateReportFields({
        ...validInput,
        description: "a".repeat(REPORT_LIMITS.descriptionMax + 1),
      }),
    );
  });

  it("rejects out-of-range and (0, 0) coordinates", () => {
    assert.ok(validateReportFields({ ...validInput, latitude: 95 }));
    assert.ok(validateReportFields({ ...validInput, longitude: -181 }));
    assert.ok(validateReportFields({ ...validInput, latitude: Number.NaN }));
    assert.ok(validateReportFields({ ...validInput, latitude: 0, longitude: 0 }));
  });
});

describe("validateReviewInput", () => {
  it("requires reason when rejecting or changing severity", () => {
    assert.ok(
      validateReviewInput({
        currentStatus: "SUBMITTED",
        currentSeverity: "MEDIUM",
        decision: "REJECTED",
        severity: "MEDIUM",
        reason: "   ",
      }),
    );
    assert.ok(
      validateReviewInput({
        currentStatus: "SUBMITTED",
        currentSeverity: "MEDIUM",
        decision: "ACCEPTED",
        severity: "HEAVY",
        reason: "",
      }),
    );
    assert.equal(
      validateReviewInput({
        currentStatus: "SUBMITTED",
        currentSeverity: "MEDIUM",
        decision: "ACCEPTED",
        severity: "MEDIUM",
        reason: "",
      }),
      null,
    );
    assert.equal(
      validateReviewInput({
        currentStatus: "SUBMITTED",
        currentSeverity: "MEDIUM",
        decision: "ACCEPTED",
        severity: "HEAVY",
        reason: "Lubang sangat dalam membahayakan pengendara",
      }),
      null,
    );
  });

  it("rejects non-reviewable statuses and overly long reasons", () => {
    assert.ok(
      validateReviewInput({
        currentStatus: "ACCEPTED",
        currentSeverity: "MEDIUM",
        decision: "REJECTED",
        severity: "MEDIUM",
        reason: "Duplikat",
      }),
    );
    assert.ok(
      validateReviewInput({
        currentStatus: "SUBMITTED",
        currentSeverity: "MEDIUM",
        decision: "REJECTED",
        severity: "MEDIUM",
        reason: "x".repeat(REPORT_LIMITS.reasonMax + 1),
      }),
    );
  });
});

describe("progress state machine and photo rules", () => {
  it("computes allowed transitions without backward jumps", () => {
    assert.deepEqual(getAllowedNextProgressStatuses("SUBMITTED"), []);
    assert.deepEqual(getAllowedNextProgressStatuses("REJECTED"), []);
    assert.deepEqual(getAllowedNextProgressStatuses("COMPLETED"), []);
    assert.deepEqual(getAllowedNextProgressStatuses("ACCEPTED"), [
      "SCHEDULED",
      "IN_PROGRESS",
      "COMPLETED",
    ]);
    assert.deepEqual(getAllowedNextProgressStatuses("IN_PROGRESS"), [
      "IN_PROGRESS",
      "COMPLETED",
    ]);

    assert.equal(getDefaultNextProgressStatus("ACCEPTED"), "SCHEDULED");
    assert.equal(getDefaultNextProgressStatus("SCHEDULED"), "IN_PROGRESS");
    assert.equal(getDefaultNextProgressStatus("IN_PROGRESS"), "COMPLETED");
  });

  it("blocks backward transition IN_PROGRESS -> SCHEDULED", () => {
    assert.ok(
      validateProgressInput({
        currentStatus: "IN_PROGRESS",
        nextStatus: "SCHEDULED",
        scheduleAt: "2026-12-28T09:00",
        hasExistingBeforePhoto: true,
        beforeObjectKey: "",
        afterObjectKey: "",
      }),
    );
  });

  it("requires schedule date for SCHEDULED", () => {
    assert.ok(
      validateProgressInput({
        currentStatus: "ACCEPTED",
        nextStatus: "SCHEDULED",
        scheduleAt: null,
        hasExistingBeforePhoto: false,
        beforeObjectKey: "",
        afterObjectKey: "",
      }),
    );
    assert.equal(
      validateProgressInput({
        currentStatus: "ACCEPTED",
        nextStatus: "SCHEDULED",
        scheduleAt: "2026-12-28T09:00",
        hasExistingBeforePhoto: false,
        beforeObjectKey: "",
        afterObjectKey: "",
      }),
      null,
    );
  });

  it("allows COMPLETED with only after-photo when before-photo already exists", () => {
    assert.equal(
      validateProgressInput({
        currentStatus: "IN_PROGRESS",
        nextStatus: "COMPLETED",
        scheduleAt: null,
        hasExistingBeforePhoto: true,
        beforeObjectKey: "",
        afterObjectKey: "progress/r1/a1/after.jpg",
      }),
      null,
    );
  });

  it("requires both before and after photos for COMPLETED when no prior before-photo exists", () => {
    assert.ok(
      validateProgressInput({
        currentStatus: "ACCEPTED",
        nextStatus: "COMPLETED",
        scheduleAt: null,
        hasExistingBeforePhoto: false,
        beforeObjectKey: "",
        afterObjectKey: "progress/r1/a1/after.jpg",
      }),
    );
    assert.equal(
      validateProgressInput({
        currentStatus: "ACCEPTED",
        nextStatus: "COMPLETED",
        scheduleAt: null,
        hasExistingBeforePhoto: false,
        beforeObjectKey: "progress/r1/a1/before.jpg",
        afterObjectKey: "progress/r1/a1/after.jpg",
      }),
      null,
    );
  });
});
