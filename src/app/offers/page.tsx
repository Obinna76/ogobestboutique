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
  return `Ends ${date.toLocaleDateString("en-NG", { day: "numeric", month: "short" })}`;
}

/** Every promotion live on the storefront right now, newest first. Banner links jump to these cards. */
export default async function OffersPage() {
  const offers = await listLivePromotions();

  return (
    <main className="mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-16">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-muted">{STORE_INFO.name}</p>
      <h1 className="mt-2 font-display text-3xl font-bold text-ink sm:text-4xl">Offers</h1>
      <p className="mt-3 max-w-xl text-sm leading-6 text-ink-muted">The latest deals and news from the boutique.</p>

      {offers.length === 0 ? (
        <div className="mt-12 rounded-2xl border border-dashed border-[#DED9D0] bg-white px-6 py-16 text-center">
          <p className="font-semibold text-ink">No offers right now</p>
          <p className="mt-1 text-sm text-ink-muted">Check back soon, or browse the latest arrivals.</p>
          <Link href="/shop" className="mt-6 inline-flex h-10 items-center rounded-full bg-ink px-6 text-sm font-semibold text-white hover:bg-[#2A2A2A]">
            Shop now
          </Link>
        </div>
      ) : (
        <div className="mt-10 grid gap-6 sm:grid-cols-2">
          {offers.map((offer) => {
            const ends = endsLabel(offer.banner.endsAt);
            const paragraphs = offer.body
              .split(/\n\s*\n/)
              .map((p) => p.trim())
              .filter(Boolean);
            return (
              <article key={offer.id} id={offer.id} className="scroll-mt-24 overflow-hidden rounded-2xl border border-[#E6E1D8] bg-white">
                {offer.heroImageUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={offer.heroImageUrl} alt="" className="aspect-[16/9] w-full object-cover" />
                )}
                <div className="p-6">
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="font-display text-xl font-bold leading-snug text-ink">{offer.headline}</h2>
                    {ends && <span className="shrink-0 rounded-full bg-[#F7F5F2] px-2.5 py-1 text-xs font-semibold text-ink-muted">{ends}</span>}
                  </div>
                  {paragraphs.map((p, i) => (
                    <p key={i} className="mt-3 text-sm leading-6 text-ink-muted">
                      {p}
                    </p>
                  ))}
                  {offer.ctaLabel && offer.ctaUrl && (
                    <a
                      href={offer.ctaUrl}
                      className="mt-5 inline-flex h-10 items-center rounded-full bg-ink px-5 text-sm font-semibold text-white hover:bg-[#2A2A2A]"
                    >
                      {offer.ctaLabel}
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
