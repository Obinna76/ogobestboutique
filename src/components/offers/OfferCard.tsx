import Link from "next/link";
import type { Promotion } from "@/lib/promotions/types";
import { ShareOfferButton } from "@/components/offers/ShareOfferButton";

export function endsLabel(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return `Ends ${date.toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" })}`;
}

/** One offer: the poster shown whole beside its message. Used on /offers and on each offer's own page. */
export function OfferCard({ offer, showShare = false }: { offer: Promotion; showShare?: boolean }) {
  const ends = endsLabel(offer.banner.endsAt);
  const paragraphs = offer.body
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  const hasLink = !!offer.ctaUrl && !!offer.ctaLabel;
  const path = `/offers/${offer.id}`;

  return (
    <article
      id={offer.id}
      className="scroll-mt-24 grid overflow-hidden rounded-3xl border border-[#E6E1D8] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)] md:grid-cols-2"
    >
      {offer.heroImageUrl && (
        <div className="flex items-center justify-center bg-[#F3F0EA] p-5 sm:p-8">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={offer.heroImageUrl} alt={offer.headline} className="max-h-[560px] w-full rounded-2xl object-contain" />
        </div>
      )}

      <div className="flex flex-col justify-center p-6 sm:p-10">
        {ends && (
          <span className="inline-flex w-fit items-center rounded-full bg-[#F7F5F2] px-3 py-1 text-xs font-semibold text-ink-muted">
            {ends}
          </span>
        )}
        <h2 className="mt-4 font-display text-2xl leading-tight font-bold tracking-tight text-ink sm:text-3xl">
          <Link href={path} className="hover:underline">
            {offer.headline}
          </Link>
        </h2>
        {paragraphs.map((p, i) => (
          <p key={i} className="mt-4 text-sm leading-7 text-ink-muted sm:text-base">
            {p}
          </p>
        ))}
        <div className="mt-8 flex flex-wrap gap-3">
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
          {showShare && <ShareOfferButton path={path} title={offer.headline} />}
        </div>
      </div>
    </article>
  );
}
