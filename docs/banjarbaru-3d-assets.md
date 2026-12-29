# Aset visual Banjarbaru 3D

Model kota 3D dibangun ulang secara reproduksibel melalui pipeline Python + geospatial di [`scripts/build-banjarbaru/`](../scripts/build-banjarbaru/) dan dioptimasi dengan `@gltf-transform/cli` (`EXT_meshopt_compression` + WebP).

## Sumber data spasial & elevasi

- **Lintasan, jaringan jalan, poligon bangunan, dan ruang publik:** [OpenStreetMap](https://www.openstreetmap.org/copyright) © OpenStreetMap contributors, ODbL. Ruas kamera mengikuti [jalan akses utara Jl. A. Yani](https://www.openstreetmap.org/way/550459645) dan [Jalan Pangeran Antasari](https://www.openstreetmap.org/way/310008555), dengan tapak eksak Balai Kota (`way/561948299`), Lapangan Murjani (`way/310008554`), lapangan bola (`way/978712580`), Taman Idaman (`way/547365851`), Minggu Raya (`way/547365852`), Halte Km. Nol (`way/1376687123`), dan UMKM Tugu Nol Kilometer (`way/1377153973`).
- **Elevasi regional:** Copernicus DEM (melalui Open-Meteo Elevation API) untuk kontur perbukitan sekitar; koridor sipil utama dikunci pada datum `Y = 0` untuk akurasi pantulan planar dan lintasan kamera.
- **Kalibrasi warna atap & kerapatan kanopi:** sampel citra udara Esri World Imagery z17 digunakan secara offline hanya untuk mengklasifikasikan material/warna atap (seng/spandek perak, biru, cokelat tua, genteng terakota) dan titik vegetasi. Citra satelit tidak disematkan ke dalam `banjarbaru.glb`.

## Referensi foto arsitektur (Wikimedia Commons 2025–2026)

- **Balai Kota Banjarbaru:** [Balai Kota Banjarbaru.jpg](https://commons.wikimedia.org/wiki/File:Balai_Kota_Banjarbaru.jpg) (CC BY-SA 4.0, 2025-03-02) dan [Gedung Balai Kota Banjarbaru.jpg](https://commons.wikimedia.org/wiki/File:Gedung_Balai_Kota_Banjarbaru.jpg) (CC BY-SA 4.0, 2025-02-27) — menara Art Deco bertingkat putih, papan `BALAI KOTA` & `PEMERINTAH KOTA BANJARBARU`, lambang kota, tangga belang hitam-putih, sayap berkolom 9–10 bay beratap sirap cokelat tua, pagar besi tombak emas, dan tiang bendera.
- **Tugu Nol Kilometer Banjarbaru:** [Tugu Nol Kilometer Banjarbaru 001.jpg](https://commons.wikimedia.org/wiki/File:Tugu_Nol_Kilometer_Banjarbaru_001.jpg) dan [002.jpg](https://commons.wikimedia.org/wiki/File:Tugu_Nol_Kilometer_Banjarbaru_002.jpg) (CC BY 4.0, 2025-04-11) — 15 portal berlian tembaga/rose-gold, 9 bollard bola beton putih, medali lingkaran 4 tingkat, lengkung tulisan `SELAMAT DATANG DI Banjarbaru`, dan 3 daun Bangkal filigree emas champagne.
- **Lapangan Dr. Murjani:** [Lapangan Sepakbola dr. Murjani Banjarbaru.jpg](https://commons.wikimedia.org/wiki/File:Lapangan_Sepakbola_dr._Murjani_Banjarbaru.jpg) (CC BY 4.0, 2025-02-27) dan [Lapangan dr. Murdjani.jpg](https://commons.wikimedia.org/wiki/File:Lapangan_dr._Murdjani.jpg) (CC BY-SA 3.0, 2026-11-21) — pembagian plaza aspal gelap utara, panggung/tribun putih, lapangan bola selatan lengkap lintasan jogging beton, pagar kawat rangka putih, pot barel hitam-emas, dan 4 menara lampu sorot T-head.

## Tekstur & langit CC0

Permukaan dasar dan foto langit memakai aset dari [Poly Haven, lisensi CC0](https://polyhaven.com/license):

- Aspal, trotoar, dan rumput — [Asphalt 04](https://polyhaven.com/a/asphalt_04), [Clean Asphalt](https://polyhaven.com/a/clean_asphalt), [Rectangular Paving](https://polyhaven.com/a/rectangular_paving), [Leafy Grass](https://polyhaven.com/a/leafy_grass).
- Bangunan dan pohon — [Clay Roof Tiles 03](https://polyhaven.com/a/clay_roof_tiles_03), [White Plaster Rough 01](https://polyhaven.com/a/white_plaster_rough_01), [Red Plaster Weathered](https://polyhaven.com/a/red_plaster_weathered), [Japanese Camphor Bark](https://polyhaven.com/a/japanese_camphor_bark), daun dari [Island Tree 02](https://polyhaven.com/a/island_tree_02).
- Langit dan cahaya lingkungan — [Kloofendal 48d Partly Cloudy (Pure Sky)](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky).

Tekstur spesifik landmark (sirap cokelat Balai Kota, fasad sayap, papan nama, tangga belang, daun Bangkal filigree, plaza/lapangan Murjani, pagar kawat, kanstin hitam-putih, dan atap seng bergelombang) dibuat secara prosedural oleh `scripts/build-banjarbaru/textures.py`. Kondisi kerusakan jalan yang ditandai dalam adegan adalah simulasi.
