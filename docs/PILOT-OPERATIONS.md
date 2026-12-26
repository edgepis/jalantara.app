# Pilot Jalantara

## Sebelum publikasi

1. Jalankan pemeriksaan konfigurasi:
   ```powershell
   npm.cmd run verify:production -- admin@example.com
   ```
2. Pastikan wilayah aktif hanya Banjarbaru dan Kalimantan Selatan.
3. Pastikan bucket `jalantara-media` privat.
4. Pastikan akun admin memiliki custom claim `admin: true`.
5. Bersihkan laporan uji dan file upload demo.

## SOP status laporan

| Status | Aksi petugas | Bukti |
|---|---|---|
| Masuk | Verifikasi lokasi, foto, dan tingkat kerusakan | Alasan jika ditolak atau tingkat diubah |
| Diterima | Terima laporan | Tidak ada foto wajib |
| Dijadwalkan | Tentukan jadwal perbaikan | Jadwal wajib |
| Dalam Perbaikan | Perbarui kegiatan | Foto sebelum wajib |
| Selesai | Tutup perbaikan | Foto sesudah wajib (foto sebelum otomatis mewarisi progres sebelumnya jika sudah ada) |

## Penghapusan data

Setiap permintaan penghapusan perlu dicatat dengan nama akun, email, ID laporan, alasan, tanggal, dan persetujuan pengelola. Jangan hapus data yang masih dibutuhkan untuk penyelesaian laporan aktif. Penghapusan dapat dilakukan dari halaman detail laporan admin atau melalui terminal:

```powershell
npm.cmd run firebase:delete-report -- <reportId>
```

Untuk menyiapkan wilayah pilot (`Banjarbaru` dan `Kalimantan Selatan`) pada project Firestore baru tanpa SQLite:

```powershell
npm.cmd run firebase:seed-regions -- --deactivate-others
```

## Backup

- Export Firestore secara berkala menggunakan akun dengan izin admin terpisah dari akun aplikasi.
- Simpan inventaris object-key Supabase Storage bersama laporan terkait.
- Uji restore pada project staging sebelum kebutuhan darurat.
- Batasi akses backup hanya untuk pengelola yang berwenang.

## Dukungan pengguna

Isi `NEXT_PUBLIC_SUPPORT_EMAIL` dan `NEXT_PUBLIC_SUPPORT_WHATSAPP` sebelum launch publik. Jangan mencantumkan nomor pribadi atau alamat email tanpa persetujuan pemiliknya.
