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
    router.push(href);
    router.refresh();
  }

  return (
    <button type="button" onClick={goBack} className={className}>
      {label}
    </button>
  );
}
