"use client";

import { useEffect, useState } from "react";

interface Banner {
  id: string;
  text: string;
  ctaLabel: string;
  ctaUrl: string;
}

const DISMISSED_KEY = "ogo-dismissed-promo";

/** A slim strip above the navbar, shown while a promotion's banner is live. Dismissed per session. */
export function PromoBanner() {
  const [banner, setBanner] = useState<Banner | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/promotions/banner")
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { banner: Banner | null } | null) => {
        if (!active || !data?.banner) return;
        if (window.sessionStorage.getItem(DISMISSED_KEY) === data.banner.id) return;
        setBanner(data.banner);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  if (!banner) return null;

  function dismiss() {
    if (banner) window.sessionStorage.setItem(DISMISSED_KEY, banner.id);
    setBanner(null);
  }

  return (
    <div className="relative z-50 bg-ink text-white">
      <div className="mx-auto flex max-w-7xl items-center justify-center gap-3 px-10 py-2.5 text-center text-sm">
        <p className="font-medium">{banner.text}</p>
        {banner.ctaLabel && banner.ctaUrl && (
          <a
            href={banner.ctaUrl}
            className="shrink-0 whitespace-nowrap rounded-full border border-white/40 px-3 py-1 text-xs font-semibold hover:bg-white hover:text-ink"
          >
            {banner.ctaLabel}
          </a>
        )}
      </div>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss announcement"
        className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-white/80 hover:text-white"
      >
        ×
      </button>
    </div>
  );
}
