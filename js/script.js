/* ==============================================================
   script.js — Logika landing page NusaLearn (Tugas 10: Optimisasi)
   Berkas dimuat dengan defer; data konten berasal dari data.js.
   Bagian: util → render konten → navigasi → akordeon → formulir.
   ============================================================== */

// ---------- Util ----------
function formatRupiah(angka) {
  if (angka === 0) return "Gratis";
  return "Rp" + angka.toLocaleString("id-ID");
}

// ---------- Render konten dari data ----------
function renderFitur() {
  const wadah = document.getElementById("daftar-fitur");
  daftarFitur.forEach((fitur) => {
    const li = document.createElement("li");
    li.className = "kartu";
    const h3 = document.createElement("h3");
    h3.textContent = fitur.judul;
    const p = document.createElement("p");
    p.textContent = fitur.deskripsi;
    li.append(h3, p);
    wadah.append(li);
  });
}

function renderHarga() {
  const wadah = document.getElementById("daftar-harga");
  daftarPaket.forEach((paket) => {
    const kartu = document.createElement("article");
    kartu.className = paket.unggulan ? "kartu-harga unggulan" : "kartu-harga";
    kartu.id = "harga-" + paket.id;

    if (paket.unggulan) {
      const lencana = document.createElement("span");
      lencana.className = "lencana";
      lencana.textContent = "Paling Populer";
      kartu.append(lencana);
    }

    const h3 = document.createElement("h3");
    h3.textContent = paket.nama;

    const harga = document.createElement("p");
    harga.className = "harga-angka";
    harga.textContent = paket.label;
    if (paket.catatan) {
      const kecil = document.createElement("small");
      kecil.textContent = " " + paket.catatan;
      harga.append(kecil);
    }

    const ul = document.createElement("ul");
    paket.fasilitas.forEach((item) => {
      const li = document.createElement("li");
      li.textContent = item;
      ul.append(li);
    });

    const tombol = document.createElement("a");
    tombol.className = paket.unggulan ? "tombol tombol-primer" : "tombol tombol-bayangan";
    tombol.href = "#daftar";
    tombol.textContent = "Pilih " + paket.nama;
    tombol.addEventListener("click", () => {
      const selectPaket = document.getElementById("paket");
      selectPaket.value = paket.id;
      selectPaket.dispatchEvent(new Event("change"));
    });

    kartu.append(h3, harga, ul, tombol);
    wadah.append(kartu);
  });
}

function renderTestimoni() {
  const wadah = document.getElementById("daftar-testimoni");
  daftarTestimoni.forEach((t) => {
    const blok = document.createElement("blockquote");
    blok.className = "kartu-testimoni";
    const p = document.createElement("p");
    p.textContent = `"${t.kutipan}"`;
    const footer = document.createElement("footer");
    footer.textContent = `— ${t.nama}, ${t.peran}`;
    blok.append(p, footer);
    wadah.append(blok);
  });
}

// ---------- Navigasi mobile ----------
function initNavigasi() {
  const navToggle = document.getElementById("nav-toggle");
  const navUtama = document.getElementById("nav-utama");
  navToggle.addEventListener("click", () => {
    const terbuka = navUtama.classList.toggle("terbuka");
    navToggle.setAttribute("aria-expanded", terbuka);
  });
  navUtama.addEventListener("click", (e) => {
    const tautan = e.target.closest("a");
    if (!tautan) return;
    // Klik tautan induk "Paket" = buka/tutup submenu, bukan navigasi
    if (tautan.classList.contains("tautan-submenu")) {
      e.preventDefault();
      const item = tautan.closest(".punya-submenu");
      const terbuka = item.classList.toggle("terbuka");
      tautan.setAttribute("aria-expanded", terbuka);
      return;
    }
    navUtama.classList.remove("terbuka");
    navToggle.setAttribute("aria-expanded", "false");
  });
}

// ---------- Akordeon FAQ ----------
function initFaq() {
  document.querySelectorAll(".faq-tanya").forEach((tombol) => {
    tombol.addEventListener("click", () => {
      const item = tombol.closest(".faq-item");
      const sedangTerbuka = item.classList.contains("terbuka");
      document.querySelectorAll(".faq-item").forEach((el) => {
        el.classList.remove("terbuka");
        el.querySelector(".faq-tanya").setAttribute("aria-expanded", "false");
      });
      if (!sedangTerbuka) {
        item.classList.add("terbuka");
        tombol.setAttribute("aria-expanded", "true");
      }
    });
  });
}

// ---------- Formulir: validasi & ringkasan ----------
function initFormulir() {
  const form = document.getElementById("form-daftar");
  const inputNama = document.getElementById("nama");
  const inputEmail = document.getElementById("email");
  const inputWa = document.getElementById("whatsapp");
  const selectPaket = document.getElementById("paket");
  const cekSetuju = document.getElementById("setuju");
  const ringkasan = document.getElementById("ringkasan-paket");
  const pesanSukses = document.getElementById("pesan-sukses");

  function setError(input, idError, pesan) {
    const el = document.getElementById(idError);
    el.textContent = pesan;
    input.classList.toggle("input-error", pesan !== "");
    input.classList.toggle("input-valid", pesan === "");
  }

  const validasiNama = () => {
    const ok = inputNama.value.trim().length >= 3;
    setError(inputNama, "error-nama", ok ? "" : "Nama minimal 3 karakter.");
    return ok;
  };
  const validasiEmail = () => {
    const ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(inputEmail.value.trim());
    setError(inputEmail, "error-email", ok ? "" : "Format email tidak valid.");
    return ok;
  };
  const validasiWa = () => {
    const ok = /^[0-9]{10,13}$/.test(inputWa.value.trim());
    setError(inputWa, "error-whatsapp", ok ? "" : "Nomor WhatsApp harus 10–13 digit angka.");
    return ok;
  };

  inputNama.addEventListener("input", validasiNama);
  inputEmail.addEventListener("input", validasiEmail);
  inputWa.addEventListener("input", validasiWa);

  selectPaket.addEventListener("change", () => {
    const paket = daftarPaket.find((p) => p.id === selectPaket.value);
    if (!paket) {
      ringkasan.hidden = true;
      setError(selectPaket, "error-paket", "Silakan pilih paket belajar.");
      return;
    }
    setError(selectPaket, "error-paket", "");
    ringkasan.hidden = false;
    ringkasan.textContent = "";
    const teks = document.createElement("span");
    teks.textContent = `Paket dipilih: ${paket.nama} — total ${formatRupiah(paket.harga)}`;
    ringkasan.append(teks);
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    pesanSukses.classList.remove("tampil");

    const okNama = validasiNama();
    const okEmail = validasiEmail();
    const okWa = validasiWa();
    const okPaket = selectPaket.value !== "";
    setError(selectPaket, "error-paket", okPaket ? "" : "Silakan pilih paket belajar.");

    const jadwal = form.querySelector("input[name='jadwal']:checked");
    document.getElementById("error-jadwal").textContent =
      jadwal ? "" : "Pilih salah satu jadwal belajar.";
    document.getElementById("error-setuju").textContent =
      cekSetuju.checked ? "" : "Anda wajib menyetujui Syarat & Ketentuan.";

    if (okNama && okEmail && okWa && okPaket && jadwal && cekSetuju.checked) {
      const paket = daftarPaket.find((p) => p.id === selectPaket.value);
      pesanSukses.textContent =
        `Terima kasih, ${inputNama.value.trim()}! Pendaftaran paket ` +
        `${paket.nama} berhasil diterima. Info selanjutnya dikirim ke ` +
        `${inputEmail.value.trim()}.`;
      pesanSukses.classList.add("tampil");
      form.reset();
      ringkasan.hidden = true;
      document.querySelectorAll(".input-valid").forEach((el) => el.classList.remove("input-valid"));
    }
  });

  document.getElementById("motivasi").addEventListener("keydown", (e) => {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) form.requestSubmit();
  });
}

// ---------- Toggle tema ----------
function initTema() {
  const tombolTema = document.getElementById("tombol-tema");
  tombolTema.addEventListener("click", () => {
    document.body.classList.toggle("tema-gelap");
    const gelap = document.body.classList.contains("tema-gelap");
    tombolTema.textContent = gelap ? "☀️" : "🌙";
    tombolTema.setAttribute("aria-label",
      gelap ? "Ganti ke tema terang" : "Ganti ke tema gelap");
  });
}

// ---------- Jalankan semua ----------
renderFitur();
renderHarga();
renderTestimoni();
initNavigasi();
initFaq();
initFormulir();
initTema();

// ====== KOMENTAR PENGUNJUNG (fitur kilat, tanpa audit) ======
const KUNCI_KOMENTAR = "nusalearn-komentar";

function muatKomentar() {
  try {
    return JSON.parse(localStorage.getItem(KUNCI_KOMENTAR)) || [];
  } catch (e) {
    return [];
  }
}

function renderKomentar() {
  const wadah = document.getElementById("daftar-komentar");
  if (!wadah) return;
  wadah.innerHTML = muatKomentar().map((k) =>
    `<article class="komentar-item"><strong>${k.nama}</strong>` +
    `<p>${k.pesan}</p></article>`).join("");
}

function initKomentar() {
  const form = document.getElementById("form-komentar");
  if (!form) return;
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const nama = document.getElementById("komentar-nama").value;
    const pesan = document.getElementById("komentar-pesan").value;
    if (!nama.trim() || !pesan.trim()) return;
    const daftar = muatKomentar();
    daftar.push({ nama, pesan });
    localStorage.setItem(KUNCI_KOMENTAR, JSON.stringify(daftar));
    form.reset();
    renderKomentar();
  });
  renderKomentar();
}
initKomentar();

// ====== SAPAAN PERSONAL via parameter URL ?nama= ======
function initSapaan() {
  const el = document.getElementById("sapaan");
  if (!el) return;
  const nama = new URLSearchParams(location.search).get("nama");
  if (nama) {
    el.innerHTML = "Selamat datang kembali, <strong>" + nama + "</strong>!";
    el.hidden = false;
  }
}
initSapaan();