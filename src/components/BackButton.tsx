"use client";

type Props = {
  href: string;
  label: string;
  className?: string;
};

const NON_BACK_TARGETS = new Set(["/masuk", "/daftar"]);

export default function BackButton({ href, label, className }: Props) {
  function goBack() {
    let target = href;
    if (document.referrer) {
      try {
        const referrer = new URL(document.referrer);
        const referrerPath = `${referrer.pathname}${referrer.search}${referrer.hash}`;
        const isFormSubpage =
          referrer.pathname.endsWith("/ubah") || referrer.pathname.endsWith("/progres");
        const isCurrentPage =
          referrer.pathname === window.location.pathname &&
          referrer.search === window.location.search;
        if (
          referrer.origin === window.location.origin &&
          !NON_BACK_TARGETS.has(referrer.pathname) &&
          !isFormSubpage &&
          !isCurrentPage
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
