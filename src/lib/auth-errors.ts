export function formatFirebaseAuthError(error: unknown, fallback: string): string {
  if (!(error instanceof Error)) return fallback;

  const code = "code" in error ? String(error.code) : "";
  switch (code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Email atau kata sandi salah. Periksa kembali lalu coba lagi.";
    case "auth/invalid-email":
      return "Format alamat email tidak valid.";
    case "auth/email-already-in-use":
      return "Email ini sudah terdaftar. Silakan masuk atau gunakan email lain.";
    case "auth/weak-password":
      return "Kata sandi terlalu lemah. Gunakan minimal 8 karakter.";
    case "auth/too-many-requests":
      return "Terlalu banyak percobaan. Tunggu beberapa saat lalu coba lagi.";
    case "auth/network-request-failed":
      return "Koneksi internet bermasalah. Periksa jaringan lalu coba lagi.";
    case "auth/user-disabled":
      return "Akun ini dinonaktifkan. Hubungi pengelola melalui halaman dukungan.";
    case "auth/popup-blocked":
      return "Popup Google diblokir browser. Izinkan popup lalu coba lagi.";
    case "auth/popup-closed-by-user":
      return "Login Google dibatalkan.";
    case "auth/account-exists-with-different-credential":
      return "Email ini sudah terdaftar dengan metode login lain.";
    case "auth/operation-not-allowed":
      return "Metode login ini belum diaktifkan pada proyek Firebase.";
    default:
      return error.message || fallback;
  }
}
