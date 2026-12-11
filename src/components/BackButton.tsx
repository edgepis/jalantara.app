"use client";

type Props = {
  href: string;
  label: string;
  className?: string;
};

export default function BackButton({ href, label, className }: Props) {
  function goBack() {
    let target = href;
    if (document.referrer) {
      try {
        const referrer = new URL(document.referrer);
        const referrerPath = `${referrer.pathname}${referrer.search}${referrer.hash}`;
        if (
          referrer.origin === window.location.origin &&
          referrerPath !== "/masuk" &&
          referrerPath !== "/daftar"
        ) {
          target = referrerPath;
        }
      } catch {
        target = href;
      }
    }
    window.location.assign(target);
  }

  return (
    <button type="button" onClick={goBack} className={className}>
      {label}
    </button>
  );
}
