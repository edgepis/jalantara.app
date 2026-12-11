"use client";

import { useRouter } from "next/navigation";

type Props = {
  href: string;
  label: string;
  className?: string;
};

export default function BackButton({ href, label, className }: Props) {
  const router = useRouter();

  function goBack() {
    const previous = document.referrer ? new URL(document.referrer) : null;
    if (previous?.origin === window.location.origin) {
      router.back();
      return;
    }
    router.push(href);
  }

  return (
    <button type="button" onClick={goBack} className={className}>
      {label}
    </button>
  );
}
