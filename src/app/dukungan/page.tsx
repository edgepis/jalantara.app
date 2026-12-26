import type { Metadata } from "next";
import Link from "next/link";
import AppHeader from "@/components/AppHeader";

export const metadata: Metadata = {
  title: "Dukungan dan Pengaduan",
};

export default function SupportPage() {
  const email = process.env.NEXT_PUBLIC_SUPPORT_EMAIL;
  const whatsapp = process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP;

  return (
    <>
      <AppHeader />
      <main id="main-content" tabIndex={-1} className="page-shell">
        <div className="page-container">
          <Link href="/" className="back-link">
            Kembali ke beranda
          </Link>
          <h1 className="page-title">Dukungan dan pengaduan</h1>
          <p className="page-subtitle">
            Gunakan kanal resmi berikut untuk bantuan terkait akun, laporan kerusakan jalan, atau
            permintaan data pribadi.
          </p>

          <div className="support-grid">
            <article className="civic-card flex flex-col justify-between gap-5">
              <div>
                <h2 className="m-0 text-xl font-bold">Hubungi pengelola pilot</h2>
                {email || whatsapp ? (
                  <div className="mt-4 grid gap-2">
                    {email && (
                      <a href={`mailto:${email}`} className="font-bold text-[#144587] underline">
                        Email: {email}
                      </a>
                    )}
                    {whatsapp && (
                      <a
                        href={`https://wa.me/${whatsapp.replace(/\D/g, "")}`}
                        target="_blank"
                        rel="noreferrer"
                        className="font-bold text-[#144587] underline"
                      >
                        WhatsApp: {whatsapp}
                      </a>
                    )}
                  </div>
                ) : (
                  <p className="mt-3 text-sm leading-relaxed text-[#475569]">
                    Email, WhatsApp, jam layanan, dan kontak PIC pengelola belum dipasang pada
                    environment aplikasi. Pengelola wajib melengkapi variabel kontak sebelum
                    publikasi luas.
                  </p>
                )}
              </div>
              <div>
                <Link href="/laporan/baru" className="btn-primary">
                  Laporkan melalui aplikasi
                </Link>
              </div>
            </article>

            <article className="civic-card flex flex-col justify-between gap-5">
              <div>
                <h2 className="m-0 text-xl font-bold">Privasi dan penghapusan data</h2>
                <p className="mt-3 text-sm leading-relaxed text-[#475569]">
                  Untuk permintaan koreksi atau penghapusan data, siapkan nama akun, email
                  terdaftar, dan ID laporan terkait agar pengelola dapat memverifikasi kepemilikan.
                </p>
              </div>
              <div>
                <Link href="/privasi" className="btn-secondary">
                  Baca kebijakan privasi
                </Link>
              </div>
            </article>
          </div>
        </div>
      </main>
    </>
  );
}
