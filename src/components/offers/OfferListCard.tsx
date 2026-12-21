import Link from "next/link";
import type { Promotion } from "@/lib/promotions/types";

export function endsLabel(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return `Ends ${date.toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" })}`;
}

/** A listing row: small thumbnail, headline, end date and one-line summary. The whole row opens the offer's page. */
export function OfferListRow({ offer }: { offer: Promotion }) {
  const ends = endsLabel(offer.banner.endsAt);
  const summary = offer.body.split(/\n\s*\n/)[0]?.replace(/\s+/g, " ").trim() ?? "";

  return (
    <li>
      <Link
        href={`/offers/${offer.id}`}
        className="group flex items-center gap-4 px-4 py-4 transition hover:bg-[#F7F5F2] sm:gap-6 sm:px-6 sm:py-5"
      >
        <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-[#F3F0EA] sm:h-24 sm:w-24">
          {offer.heroImageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={offer.heroImageUrl}
              alt=""
              loading="lazy"
              className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
            />
          ) : (
            <span className="flex h-full w-full items-center justify-center font-display text-2xl font-bold text-ink-muted">
              {offer.headline.charAt(0)}
            </span>
          )}
        </div>

        <div className="min-w-0 flex-1">
          {ends && <p className="text-[11px] font-semibold tracking-[0.16em] text-ink-muted uppercase">{ends}</p>}
          <h2 className="mt-1 truncate font-display text-base font-bold tracking-tight text-ink sm:text-lg">
            {offer.headline}
          </h2>
          {summary && <p className="mt-1 line-clamp-1 text-sm text-ink-muted">{summary}</p>}
        </div>

        <span
          aria-hidden
          className="hidden shrink-0 text-lg text-ink transition-transform duration-300 group-hover:translate-x-1 sm:block"
        >
          →
        </span>
      </Link>
    </li>
  );
}
