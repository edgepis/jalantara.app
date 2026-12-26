import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { formatFirebaseAuthError } from "../src/lib/auth-errors";

describe("formatFirebaseAuthError", () => {
  it("translates known Firebase auth error codes to Indonesian", () => {
    const err = Object.assign(new Error("Firebase: Error (auth/invalid-credential)."), {
      code: "auth/invalid-credential",
    });
    assert.equal(
      formatFirebaseAuthError(err, "Gagal"),
      "Email atau kata sandi salah. Periksa kembali lalu coba lagi.",
    );

    const inUse = Object.assign(new Error("email already in use"), {
      code: "auth/email-already-in-use",
    });
    assert.match(formatFirebaseAuthError(inUse, "Gagal"), /sudah terdaftar/i);
  });

  it("falls back gracefully on non-Error values", () => {
    assert.equal(formatFirebaseAuthError("unknown", "Autentikasi gagal."), "Autentikasi gagal.");
  });
});
