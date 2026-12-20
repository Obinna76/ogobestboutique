import type { Metadata } from "next";
import Link from "next/link";
import { listLivePromotions } from "@/lib/promotions/promotions";
import { STORE_INFO } from "@/lib/constants/store";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Offers",
  description: `Current offers and promotions from ${STORE_INFO.name}.`,
};

function endsLabel(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return `Ends ${date.toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" })}`;
}

/**
 * Every promotion live on the storefront right now, newest first. Banner links jump to these cards.
 * Each poster is shown whole (never cropped), beside its message.
 */
export default async function OffersPage() {
  const offers = await listLivePromotions();

  return (
    <main className="bg-surface">
      <section className="border-b border-[#ECE8E1] bg-[#F7F5F2]">
        <div className="mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-16">
          <p className="text-[11px] font-semibold tracking-[0.22em] text-ink-muted uppercase">{STORE_INFO.name}</p>
          <h1 className="mt-3 font-display text-4xl font-bold tracking-tight text-ink sm:text-5xl">Offers</h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-ink-muted">
            The latest deals and news from the boutique.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-14">
        {offers.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[#DED9D0] bg-white px-6 py-20 text-center">
            <p className="font-display text-xl font-bold text-ink">No offers right now</p>
            <p className="mt-2 text-sm text-ink-muted">Check back soon, or browse the latest arrivals.</p>
            <Link
              href="/shop"
              className="mt-7 inline-flex h-11 items-center rounded-full bg-ink px-7 text-sm font-semibold text-white transition hover:bg-[#2A2A2A]"
            >
              Shop now
            </Link>
          </div>
        ) : (
          <div className="space-y-8 sm:space-y-10">
            {offers.map((offer) => {
              const ends = endsLabel(offer.banner.endsAt);
              const paragraphs = offer.body
                .split(/\n\s*\n/)
                .map((p) => p.trim())
                .filter(Boolean);
              const hasLink = !!offer.ctaUrl && !!offer.ctaLabel;
              return (
                <article
                  key={offer.id}
                  id={offer.id}
                  className="scroll-mt-24 grid overflow-hidden rounded-3xl border border-[#E6E1D8] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)] md:grid-cols-2"
                >
                  {offer.heroImageUrl && (
                    <div className="flex items-center justify-center bg-[#F3F0EA] p-5 sm:p-8">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={offer.heroImageUrl}
                        alt={offer.headline}
                        className="max-h-[560px] w-full rounded-2xl object-contain"
                      />
                    </div>
                  )}

                  <div className="flex flex-col justify-center p-6 sm:p-10">
                    {ends && (
                      <span className="inline-flex w-fit items-center rounded-full bg-[#F7F5F2] px-3 py-1 text-xs font-semibold text-ink-muted">
                        {ends}
                      </span>
                    )}
                    <h2 className="mt-4 font-display text-2xl leading-tight font-bold tracking-tight text-ink sm:text-3xl">
                      {offer.headline}
                    </h2>
                    {paragraphs.map((p, i) => (
                      <p key={i} className="mt-4 text-sm leading-7 text-ink-muted sm:text-base">
                        {p}
                      </p>
                    ))}
                    <div className="mt-8">
                      {hasLink ? (
                        <a
                          href={offer.ctaUrl}
                          className="inline-flex h-11 items-center rounded-full bg-ink px-7 text-sm font-semibold text-white transition hover:bg-[#2A2A2A]"
                        >
                          {offer.ctaLabel}
                        </a>
                      ) : (
                        <Link
                          href="/shop"
                          className="inline-flex h-11 items-center rounded-full bg-ink px-7 text-sm font-semibold text-white transition hover:bg-[#2A2A2A]"
                        >
                          Shop the offer
                        </Link>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
