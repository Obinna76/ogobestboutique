import type { Metadata } from "next";
import Link from "next/link";
import { listLivePromotions } from "@/lib/promotions/promotions";
import { STORE_INFO } from "@/lib/constants/store";
import { OfferListRow } from "@/components/offers/OfferListCard";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Offers",
  description: `Current offers and promotions from ${STORE_INFO.name}.`,
};

/** Every promotion live on the storefront right now, newest first. Each offer has its own shareable page. */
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
          <ul className="divide-y divide-[#ECE8E1] overflow-hidden rounded-3xl border border-[#E6E1D8] bg-white">
            {offers.map((offer) => (
              <OfferListRow key={offer.id} offer={offer} />
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}
