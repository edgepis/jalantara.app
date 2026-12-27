# Jalantara • Menyusuri Banjarbaru

**Draf untuk ditinjau.** Arah visual yang dipilih adalah C, *stylized realism*. Koridor, posisi kamera, dan ritme di bawah adalah usulan untuk landing page.

## Pengalaman yang dituju

Pengunjung menggerakkan kamera dengan menggulir halaman. Mereka bisa mengenali pusat Banjarbaru dari bentuk ruas, lapangan yang terbuka di kanan, dan siluet Balai Kota di depan. Di dekat permukaan aspal, mereka melihat bagaimana satu titik kerusakan bisa dilaporkan. Setiap saat mereka bisa langsung membuat laporan atau memeriksa peta.

## Koridor yang diusulkan

![Peta dengan empat titik kamera di pusat Banjarbaru](banjarbaru-rute.png)

Dua ruas satu arah yang tersambung membentuk lintasan darat sekitar 430 m ke utara. Pengukuran mengikuti garis tengah di peta, dari sisi utara Jl. A. Yani sampai Jl. Panglima Batur. Tugu berada sedikit di selatan titik awal. Balai Kota berada di seberang jalan di ujung lintasan. Keduanya menjadi acuan pandangan kamera. Jalan akses sepanjang sekitar 130,4 m belum memiliki nama pada data yang diperiksa. Ruas berikutnya adalah Jl. Pangeran Antasari sepanjang sekitar 299,3 m. [Akses utara](https://www.openstreetmap.org/way/550459645) · [Pangeran Antasari](https://www.openstreetmap.org/way/310008555) · [© OpenStreetMap contributors, ODbL](https://www.openstreetmap.org/copyright)

Bentuk jalan, taman, lapangan, dan tapak bangunan berasal dari OpenStreetMap. Dalam area studi sekitar 410 × 580 m, hanya 7 dari 139 objek bangunan yang punya tinggi atau jumlah lantai. Gunakan foto lapangan yang diizinkan atau referensi berlisensi untuk memeriksa fasad, atap, pohon, dan marka. Sebelum ada referensi, tandai model landmark sebagai studi bentuk. Periksa juga elemen peta yang meragukan seperti ruas yang tergambar melintasi lapangan. Status kerusakan jalan di lokasi ini tidak diketahui.

## Satu pengambilan gambar

| Gulir | Posisi dan gerak | Tampilan dan tindakan |
| --- | --- | --- |
| 0–15% | Mulai 65–80 m di atas sisi selatan Tugu, melihat ke utara. Meluncur turun melewati simpang A. Yani. | Judul “Jalan rusak? Laporkan.” di sisi kiri. Buat laporan dan Lihat peta langsung tersedia. |
| 15–38% | Terbang rendah melewati akses di sisi barat Taman Idaman. Ikuti tikungan kecil di ujung selatan Murjani. Turun dari 12 m ke sekitar 2,4 m setelah tikungan. | Judul menghilang saat lapangan mulai terlihat. Nama jalan muncul sekali di pinggir layar. |
| 38–68% | Bergerak setinggi pandangan pengendara di sisi barat lapangan. Dekat titik ketiga, alokasikan lebih banyak gerak gulir untuk sekitar 20 m terakhir. Kamera menunduk perlahan ke contoh retakan, sambil menjaga cakrawala stabil. | Garis kuning menandai area retak pada aspal. Label “Simulasi pelaporan” menyertai contoh. Teks singkat “Foto dari tempat aman, lalu tandai lokasi.” |
| 68–85% | Kembali memandang jalan, lewatkan contoh tambalan dan pembatas pekerjaan. Mendekati Panglima Batur, pandangan mengarah ke fasad Balai Kota. | Tawarkan “Pantau laporan saya”. Tahap penerimaan, jadwal dan foto hasil diperlihatkan sebagai contoh alur. |
| 85–100% | Kamera naik di ujung jalan dan menunduk sampai tampak atas dengan utara di atas. Bentuk Lapangan Murjani menjadi acuan saat peta 2D masuk. | Selaraskan pusat dan skala peta dengan adegan terakhir. Lepas posisi lengket. Hilangkan seluruh penanda simulasi sebelum menampilkan laporan publik. |

**Uji gerak terpenting.** Di belokan masuk Antasari, satu pohon dekat kamera melintas cepat di tepi layar. Di belakangnya Lapangan Murjani terbuka perlahan dan Balai Kota hampir diam. Efek ini berasal dari jarak objek tiga dimensi. Gunakan sudut pandang stabil dan gerak maju sepanjang lintasan, hindari zoom layar, goyangan kepala, rotasi mendadak, atau perpindahan antargambar AI.

## Rupa kota dan batas pemodelan

- Modelkan satu koridor. Tugu, tepi Murjani dan Balai Kota mendapat detail utama di Blender. Bangunan sekitar memakai tapak asli dengan tinggi perkiraan, material sederhana, dan variasi atap yang konsisten dengan referensi.
- Pilih pagi cerah dengan cahaya dari timur, bayangan pohon melintang di jalan, aspal berbutir, cat marka dengan sedikit aus, beton kusam, serta vegetasi tropis. Kuning marka dipakai untuk aksi dan penunjuk lokasi. Minimalkan tulisan yang melayang di atas kota.
- Modelkan kerusakan contoh secara lokal di permukaan jalan. Jangan mengaitkan kondisi ilustratif dengan laporan warga, ataupun menampilkan foto awal privat. Gerak lingkungan cukup dari dedaunan halus dan beberapa kendaraan dengan jalur terpisah dari kamera. Kendaraan dapat dihilangkan bila mengganggu pandangan atau memperberat HP.

## Pilihan pendekatan

| Pendekatan | Manfaat dan biaya |
| --- | --- |
| A • Replika fotorealistis | Potensi kemiripan tertinggi, membutuhkan dokumentasi jalan, tekstur serta ukuran bangunan yang lebih lengkap. |
| B • Maket arsitektur | Lebih hemat aset dan jelas dari udara. Keseragaman material mengurangi ciri jalan saat kamera rendah. |
| **C • Stylized realism, dipilih** | Tata ruang asli dengan model dan material buatan tangan. Prioritas pada landmark dan detail yang dilalui kamera, sehingga produksi bisa berfokus pada satu rute. |

Google Earth menjadi referensi perpindahan perspektif. Produksi memakai data terbuka dan model 3D sendiri. Gambar AI dari studi sebelumnya dikeluarkan dari arah seni ini.

## Interaksi dan integrasi

- Pertahankan Next.js, Three.js, GSAP ScrollTrigger dan Leaflet yang ada. Posisi kamera mengikuti jarak sepanjang jalur yang diturunkan dari koordinat lokal dalam meter. Gunakan interpolasi yang tidak memotong trotoar. Arah pandangan mengambil sampel beberapa meter di depan. Pertahankan posisi dan arah pada progres yang sama saat menggulir mundur.
- Mulai pengujian dengan jarak gulir sekitar lima tinggi layar untuk seluruh perjalanan. Ruas panjang ditempuh saat kamera lebih tinggi. Perlambat di tikungan dan titik contoh. Gunakan satu pengendali gulir bawaan, tanpa penumpukan efek pelicin. Hentikan render saat adegan di luar layar. Sediakan Lewati perjalanan dan tautan langsung ke peta. Menu, fokus keyboard, serta tombol akun tetap bisa dipakai.
- Di HP, sisakan jalur pandang pada bagian tengah bawah. Tempatkan teks di atas, gunakan satu tindakan utama dan jalan pintas ke peta. Untuk pengurangan gerak, WebGL tidak tersedia, atau perangkat yang kewalahan, gunakan satu render statis dari model yang sama, diikuti peta dan isi halaman biasa.
- Arahkan Buat laporan ke alur yang tersedia di /laporan/baru. Tamu perlu masuk. Perubahan tujuan sesudah login memerlukan pekerjaan tambahan di autentikasi dan berada di luar usulan visual ini. Sesuaikan Laporan saya atau Antrean dengan peran akun.
- Sesudah perjalanan, tampilkan peta dan daftar laporan tersinkronisasi, filter wilayah dan status, tiga langkah melapor, bukti hasil dari detail publik bila tersedia, ajakan melapor, serta footer privasi dan dukungan. Bedakan data kosong, filter tanpa hasil, dan gagal memuat. Sediakan coba lagi. Tampilkan atribusi pada peta dan visualisasi berbasis data OSM.

## Keputusan untuk uji pertama

- **Referensi landmark.** Repo saat ini hanya menyertakan foto contoh aspal. Untuk uji gerak, pakai bentuk dasar dari tapak bangunan. Sebelum mengklaim kemiripan dengan lokasi asli, cocokkan Tugu, tepi lapangan, dan Balai Kota dengan foto terkini yang izin penggunaannya jelas. Simpan sumber dan ketentuan lisensi per aset. Model sederhana cukup untuk tinjauan internal. Bila referensi masih kurang saat rilis, gunakan tampilan peta publik sebagai pembuka.
- **Cakupan peta.** Saat perpindahan, gunakan tampilan lokal Murjani. Setelah itu, perluas batas peta satu kali hingga mencakup laporan yang lolos filter. Hentikan penyesuaian otomatis jika pengguna sudah berinteraksi. Bila hanya satu titik, batasi pembesaran pada skala lingkungan. Bila kosong, gunakan pusat dan zoom 11 bawaan aplikasi. Tautan Lihat peta langsung membuka cakupan hasil.
- **Daftar dan hitungan.** Filter wilayah serta status menentukan isi daftar, angka ringkasan, dan titik yang tersedia. Geser dan zoom hanya mengubah area yang terlihat. Memilih satu baris memusatkan peta pada lokasi terkait. Sediakan tombol “Tampilkan semua hasil” untuk mengembalikan cakupan peta.

## Cara menilai rancangan

1. Sesudah persetujuan, uji dulu belokan menuju tepi barat Murjani dengan model sederhana, satu pohon, bentuk gedung utama dan marka. Tanyakan kepada warga Banjarbaru lokasi yang mereka kenali sebelum nama jalan muncul.
2. Periksa maju dan mundur pada progres yang sama, jarak ke bangunan, stabilitas cakrawala dan perpindahan ke peta. Pastikan orang dapat mencapai laporan atau peta tanpa menuntaskan animasi.
3. Uji layar kecil, keyboard, pengurangan gerak dan kegagalan pemuatan data. Targetkan setidaknya 30 fps selama perjalanan pada HP kelas menengah yang diuji. Prioritaskan pemuatan tombol dan gambar awal, lalu muat geometri bertahap. Ukur sebelum menetapkan detail model akhir.
4. Tim pembuat bebas menentukan kepadatan mesh, kompresi, ukuran tekstur, pencahayaan tersimpan, kurva gerak dan jarak gulir final berdasarkan hasil pengujian. Rute, akurasi visual landmark, serta kenyamanan gerak perlu ditinjau sebelum produksi penuh.
