"use client";

import { useEffect } from "react";
import Link from "next/link";

/** Shown when a page crashes. The layout around it (navigation, footer) stays in place. */
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="bg-surface">
      <section className="mx-auto flex max-w-xl flex-col items-center px-5 py-24 text-center sm:py-32">
        <p className="text-[11px] font-semibold tracking-[0.22em] text-ink-muted uppercase">Something went wrong</p>
        <h1 className="mt-3 font-display text-4xl font-bold tracking-tight text-ink sm:text-5xl">We hit a snag</h1>
        <p className="mt-4 text-sm leading-7 text-ink-muted">
          This page could not load. Please try again. If it keeps happening, contact us and we will help.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex h-11 items-center rounded-full bg-ink px-7 text-sm font-semibold text-white transition hover:bg-[#2A2A2A]"
          >
            Try again
          </button>
          <Link
            href="/"
            className="inline-flex h-11 items-center rounded-full border border-[#DED9D0] px-7 text-sm font-semibold text-ink transition hover:border-ink"
          >
            Home
          </Link>
        </div>
      </section>
    </main>
  );
}
