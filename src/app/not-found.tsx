import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Page not found",
};

export default function NotFound() {
  return (
    <main className="bg-surface">
      <section className="mx-auto flex max-w-xl flex-col items-center px-5 py-24 text-center sm:py-32">
        <p className="text-[11px] font-semibold tracking-[0.22em] text-ink-muted uppercase">Error 404</p>
        <h1 className="mt-3 font-display text-4xl font-bold tracking-tight text-ink sm:text-5xl">Page not found</h1>
        <p className="mt-4 text-sm leading-7 text-ink-muted">
          The page you are looking for has moved or does not exist. Try the shop, or go back to the home page.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link
            href="/shop"
            className="inline-flex h-11 items-center rounded-full bg-ink px-7 text-sm font-semibold text-white transition hover:bg-[#2A2A2A]"
          >
            Shop now
          </Link>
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
