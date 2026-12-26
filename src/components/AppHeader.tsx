import Link from "next/link";
import { Suspense } from "react";
import PublicNav from "@/components/PublicNav";
import UserMenu from "@/components/UserMenu";

export function BrandMark() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <svg viewBox="0 0 48 48" fill="none">
        <path
          d="M24 5.5c-8.2 0-14.8 6.6-14.8 14.8C9.2 31 24 42.5 24 42.5S38.8 31 38.8 20.3C38.8 12.1 32.2 5.5 24 5.5Z"
          fill="#FFFFFF"
        />
        <path
          d="M24 12.5c-4.5 0-8.1 3.6-8.1 8.1 0 5.9 8.1 12.2 8.1 12.2s8.1-6.3 8.1-12.2c0-4.5-3.6-8.1-8.1-8.1Z"
          fill="#F2B705"
        />
        <path d="m24 16.5 5 5.1-5 5.1-5-5.1 5-5.1Z" fill="#0E223D" />
      </svg>
    </span>
  );
}

export default function AppHeader() {
  return (
    <header className="site-header">
      <div className="site-header-inner">
        <Link href="/" className="brand" aria-label="Beranda Jalantara">
          <BrandMark />
          <span className="brand-copy">
            <strong translate="no">JALANTARA</strong>
            <small>Lapor dan pantau jalan</small>
          </span>
        </Link>

        <Suspense fallback={<div className="site-nav" aria-hidden="true" />}>
          <PublicNav />
        </Suspense>

        <div className="site-header-right">
          <UserMenu />
        </div>
      </div>
    </header>
  );
}
