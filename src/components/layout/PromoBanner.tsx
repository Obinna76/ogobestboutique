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
 * A slim strip above the navbar. When several promotions are live it slides through them one at a
 * time. Hovering or focusing pauses the rotation. The text links to the offer. Dismissing hides it
 * for the session; a newly published promotion brings it back.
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

  const current = index % count;

  function dismiss() {
    window.sessionStorage.setItem(DISMISSED_KEY, banners.map((b) => b.id).join(","));
    setBanners([]);
  }

  function step(delta: number) {
    setIndex((i) => (i + delta + count) % count);
  }

  return (
    <div
      className="relative z-50 overflow-hidden bg-ink text-white"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      aria-roledescription="announcements"
    >
      {/* Every message sits side by side; the track slides to the current one */}
      <div
        className="flex py-2.5 text-center text-sm transition-transform duration-700 ease-in-out motion-reduce:transition-none"
        style={{ transform: `translateX(-${current * 100}%)` }}
        aria-live="polite"
      >
        {banners.map((b, i) => (
          <div key={b.id} aria-hidden={i !== current} className="flex w-full shrink-0 items-center justify-center px-12">
            <a
              href={b.ctaUrl}
              tabIndex={i === current ? 0 : -1}
              className="min-w-0 truncate font-medium hover:underline"
            >
              {b.text}
            </a>
          </div>
        ))}
      </div>

      {count > 1 && (
        <>
          <button
            type="button"
            onClick={() => step(-1)}
            aria-label="Previous announcement"
            className="absolute top-1/2 left-2 -translate-y-1/2 rounded-full px-1.5 text-white/80 hover:text-white"
          >
            ‹
          </button>
          <button
            type="button"
            onClick={() => step(1)}
            aria-label="Next announcement"
            className="absolute top-1/2 right-9 -translate-y-1/2 rounded-full px-1.5 text-white/80 hover:text-white"
          >
            ›
          </button>
          <div className="absolute bottom-0.5 left-1/2 flex -translate-x-1/2 gap-1">
            {banners.map((b, i) => (
              <button
                key={b.id}
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Show announcement ${i + 1}`}
                className={`h-1 w-1 rounded-full transition-colors ${i === current ? "bg-white" : "bg-white/35"}`}
              />
            ))}
          </div>
        </>
      )}

      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss announcement"
        className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full p-1 text-white/80 hover:text-white"
      >
        ×
      </button>
    </div>
  );
}
