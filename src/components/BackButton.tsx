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
    if (window.history.length > 1) {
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
