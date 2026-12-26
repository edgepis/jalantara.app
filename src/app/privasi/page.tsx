import type { Metadata } from "next";
import Link from "next/link";
import AppHeader from "@/components/AppHeader";

export const metadata: Metadata = {
  title: "Kebijakan Privasi",
};

export default function PrivacyPage() {
  return (
    <>
      <AppHeader />
      <main id="main-content" tabIndex={-1} className="page-shell">
        <div className="page-container page-container-narrow">
          <Link href="/" className="back-link">
            Kembali ke beranda
          </Link>
          <article className="civic-card policy-prose mt-4">
            <h1 className="page-title">Kebijakan Privasi Jalantara</h1>
            <p className="page-subtitle">
              Jalantara mengumpulkan data minimum yang diperlukan untuk menerima, memverifikasi,
              dan menindaklanjuti laporan kerusakan jalan.
            </p>

            <h2>Data yang dikumpulkan</h2>
            <ul>
              <li>Nama, alamat email, dan identitas akun autentikasi.</li>
              <li>Koordinat lokasi, wilayah, patokan jalan, dan deskripsi laporan.</li>
              <li>Foto bukti laporan serta foto perkembangan perbaikan.</li>
              <li>Riwayat status dan catatan tindak lanjut petugas.</li>
            </ul>

            <h2>Penggunaan data</h2>
            <p>
              Data digunakan untuk verifikasi laporan, koordinasi petugas, pemantauan progres, dan
              penyajian status publik. Identitas pelapor dan foto laporan awal tidak ditampilkan
              kepada publik.
            </p>

            <h2>Lokasi dan foto</h2>
            <p>
              Lokasi dan foto hanya dikirim atas tindakan pengguna. Pengguna dapat memeriksa pin
              lokasi dan memilih foto yang diunggah sebelum mengirim laporan.
            </p>

            <h2>Penyimpanan dan akses</h2>
            <p>
              Identitas akun disimpan oleh Firebase Authentication, data laporan di Cloud
              Firestore, dan file foto di Supabase Storage privat. Hanya petugas berwenang dan
              pemilik laporan yang dapat mengakses detail privat yang relevan.
            </p>

            <h2>Penghapusan data</h2>
            <p>
              Permintaan koreksi atau penghapusan akun dan laporan dapat diajukan melalui halaman
              dukungan. Penghapusan tetap dapat dibatasi jika data dibutuhkan untuk dokumentasi
              operasional atau penyelesaian laporan aktif.
            </p>
          </article>
        </div>
      </main>
    </>
  );
}
