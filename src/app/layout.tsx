import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Jalantara - Pantau Kerusakan Jalan",
  description: "Laporkan kerusakan jalan dan pantau tindak lanjut perbaikan.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
