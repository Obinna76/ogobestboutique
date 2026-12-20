"use client";

import { useEffect, useState } from "react";

interface Banner {
  id: string;
  text: string;
  ctaLabel: string;
  ctaUrl: string;
}

const DISMISSED_KEY = "ogo-dismissed-promo";
const ROTATE_MS = 5000;

/**
 * A slim strip above the navbar. When several promotions are live it rotates through them one at a
 * time. Hovering or focusing pauses the rotation. Dismissing hides it for the session; a newly
 * published promotion brings it back.
 */
export function PromoBanner() {
  const [banners, setBanners] = useState<Banner[]>([]);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/promotions/banner")
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { banners: Banner[] } | null) => {
        if (!active || !data?.banners?.length) return;
        const signature = data.banners.map((b) => b.id).join(",");
        if (window.sessionStorage.getItem(DISMISSED_KEY) === signature) return;
        setBanners(data.banners);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const count = banners.length;
  useEffect(() => {
    if (count < 2 || paused) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) return;
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % count), ROTATE_MS);
    return () => window.clearInterval(timer);
  }, [count, paused]);

  if (count === 0) return null;

  const current = banners[index % count];

  function dismiss() {
    window.sessionStorage.setItem(DISMISSED_KEY, banners.map((b) => b.id).join(","));
    setBanners([]);
  }

  function step(delta: number) {
    setIndex((i) => (i + delta + count) % count);
  }

  return (
    <div
      className="relative z-50 bg-ink text-white"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      aria-roledescription="announcements"
    >
      <div className="mx-auto flex max-w-7xl items-center justify-center gap-2 px-10 py-2.5 text-center text-sm sm:gap-3">
        {count > 1 && (
          <button type="button" onClick={() => step(-1)} aria-label="Previous announcement" className="shrink-0 rounded-full px-1.5 text-white/80 hover:text-white">
            ‹
          </button>
        )}
        <p className="min-w-0 truncate font-medium" aria-live="polite">
          {current.text}
        </p>
        {current.ctaLabel && (
          <a
            href={current.ctaUrl}
            className="shrink-0 whitespace-nowrap rounded-full border border-white/40 px-3 py-1 text-xs font-semibold hover:bg-white hover:text-ink"
          >
            {current.ctaLabel}
          </a>
        )}
        {count > 1 && (
          <button type="button" onClick={() => step(1)} aria-label="Next announcement" className="shrink-0 rounded-full px-1.5 text-white/80 hover:text-white">
            ›
          </button>
        )}
      </div>
      {count > 1 && (
        <div className="absolute bottom-0.5 left-1/2 flex -translate-x-1/2 gap-1">
          {banners.map((b, i) => (
            <button
              key={b.id}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={`Show announcement ${i + 1}`}
              className={`h-1 w-1 rounded-full ${i === index % count ? "bg-white" : "bg-white/35"}`}
            />
          ))}
        </div>
      )}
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
