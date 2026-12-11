import AppHeader from "@/components/AppHeader";
import Link from "next/link";

export default function PrivacyPage() {
  return (
    <main className="report-page">
      <AppHeader />
      <section className="report-page-inner">
        <Link href="/" className="report-page-back">← Kembali ke peta</Link>
        <article className="policy-card">
          <p className="section-kicker">Informasi penggunaan data</p>
          <h1>Kebijakan Privasi Jalantara</h1>
          <p>Jalantara mengumpulkan data minimum yang diperlukan untuk menerima dan menindaklanjuti laporan kerusakan jalan.</p>

          <h2>Data yang dikumpulkan</h2>
          <ul>
            <li>Nama, email, dan identitas akun autentikasi.</li>
            <li>Koordinat lokasi, wilayah, patokan jalan, dan deskripsi laporan.</li>
            <li>Foto bukti laporan serta foto perkembangan perbaikan.</li>
            <li>Riwayat status dan catatan tindak lanjut petugas.</li>
          </ul>

          <h2>Penggunaan data</h2>
          <p>Data digunakan untuk verifikasi laporan, koordinasi petugas, pemantauan progres, dan penyajian status publik. Pelapor tidak ditampilkan sebagai identitas publik.</p>

          <h2>Lokasi dan foto</h2>
          <p>Lokasi dan foto hanya dikirim atas tindakan pengguna. Pengguna dapat memilih foto dan memeriksa lokasi pin sebelum mengirim laporan.</p>

          <h2>Penyimpanan dan akses</h2>
          <p>Identitas akun disimpan oleh Firebase, data laporan oleh Firestore, dan foto oleh Supabase Storage privat. Hanya petugas berwenang dan pemilik laporan dapat mengakses detail yang relevan.</p>

          <h2>Penghapusan data</h2>
          <p>Permintaan penghapusan akun atau laporan dapat diajukan melalui halaman dukungan. Penghapusan tetap dapat dibatasi jika data diperlukan untuk dokumentasi operasional atau kewajiban penyelesaian laporan.</p>
        </article>
      </section>
    </main>
  );
}
