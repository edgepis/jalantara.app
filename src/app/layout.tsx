import type { Metadata, Viewport } from "next";
import { Geist, IBM_Plex_Mono, Inter_Tight } from "next/font/google";
import "./globals.css";

const interTight = Inter_Tight({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-display",
  display: "swap",
});

const geist = Geist({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Jalantara | Lapor dan Pantau Jalan Rusak",
    template: "%s | Jalantara",
  },
  description:
    "Laporkan kerusakan jalan di Banjarbaru dan Kalimantan Selatan, lalu pantau keputusan, jadwal, dan hasil perbaikannya.",
};

export const viewport: Viewport = {
  themeColor: "#11151C",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="id"
      className={`${interTight.variable} ${geist.variable} ${ibmPlexMono.variable}`}
    >
      <body className="min-h-dvh flex flex-col">
        <a href="#main-content" className="skip-link">
          Langsung ke konten utama
        </a>
        {children}
      </body>
    </html>
  );
}
