"use client";

import { useEffect, useState } from "react";

interface PromoCardItem {
  id: string;
  headline: string;
  message: string;
  imageUrl: string;
  ctaLabel: string;
  ctaUrl: string;
}

const ROTATE_MS = 5000;

/**
 * Advert card shown at the top of the shop page. One image fills a 3:1 card.
 * Shows only live promotions that have an image. Several slide sideways in turn;
 * hovering pauses them. Reduced-motion visitors get an instant change instead.
 */
export function ShopPromoCard({ className = "mt-5" }: { className?: string }) {
  const [items, setItems] = useState<PromoCardItem[]>([]);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/promotions/banner")
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { banners: PromoCardItem[] } | null) => {
        if (!active || !data?.banners) return;
        setItems(data.banners.filter((b) => b.imageUrl));
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const count = items.length;
  useEffect(() => {
    if (count < 2 || paused) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % count), ROTATE_MS);
    return () => window.clearInterval(timer);
  }, [count, paused]);

  if (count === 0) return null;

  const current = index % count;

  return (
    <div
      className={`relative overflow-hidden rounded-2xl bg-ink text-white ${className}`}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      aria-roledescription="carousel"
      aria-label="Offers"
    >
      <div className="relative aspect-[3/1] max-h-56 w-full overflow-hidden">
        {/* Every slide sits side by side; the track slides to the current one */}
        <div
          className="flex h-full transition-transform duration-700 ease-in-out motion-reduce:transition-none"
          style={{ transform: `translateX(-${current * 100}%)` }}
        >
          {items.map((item, i) => (
            <a
              key={item.id}
              href={item.ctaUrl}
              aria-hidden={i !== current}
              tabIndex={i === current ? 0 : -1}
              className="group relative block h-full w-full shrink-0"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.imageUrl}
                alt=""
                className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-[1.02]"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/35 to-transparent" />
              <div className="absolute inset-0 flex flex-col justify-center gap-1.5 px-5 sm:px-8">
                <p className="max-w-[70%] font-sans text-base leading-tight font-extrabold sm:text-2xl">{item.headline}</p>
                {item.message && (
                  <p className="hidden max-w-[70%] text-xs text-white/85 sm:block sm:text-sm">{item.message}</p>
                )}
                {item.ctaLabel && (
                  <span className="mt-2 inline-flex w-fit items-center rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-ink">
                    {item.ctaLabel}
                  </span>
                )}
              </div>
            </a>
          ))}
        </div>
      </div>

      {count > 1 && (
        <>
          <div className="absolute bottom-2.5 left-1/2 flex -translate-x-1/2 gap-1.5">
            {items.map((item, i) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Show offer ${i + 1}`}
                className={`h-1.5 w-1.5 rounded-full transition-colors ${i === current ? "bg-white" : "bg-white/40"}`}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={() => setIndex((i) => (i - 1 + count) % count)}
            aria-label="Previous offer"
            className="absolute top-1/2 left-2 -translate-y-1/2 rounded-full bg-black/40 px-2 py-0.5 text-white hover:bg-black/60"
          >
            ‹
          </button>
          <button
            type="button"
            onClick={() => setIndex((i) => (i + 1) % count)}
            aria-label="Next offer"
            className="absolute top-1/2 right-2 -translate-y-1/2 rounded-full bg-black/40 px-2 py-0.5 text-white hover:bg-black/60"
          >
            ›
          </button>
        </>
      )}
    </div>
  );
}
