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
    const historyState = window.history.state as { idx?: number } | null;
    if (typeof historyState?.idx === "number" && historyState.idx > 0) {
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
