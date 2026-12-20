import type { Metadata } from "next";
import Link from "next/link";
import { getPromotion } from "@/lib/promotions/promotions";
import { isLiveNow, type Promotion } from "@/lib/promotions/types";
import { STORE_INFO } from "@/lib/constants/store";
import { socialImageUrl } from "@/lib/cloudinary/image";
import { OfferCard } from "@/components/offers/OfferCard";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

/** The promotion, only while it is live on the storefront. Anything else is treated as ended. */
async function loadLiveOffer(id: string): Promise<Promotion | null> {
  try {
    const promotion = await getPromotion(id);
    if (!promotion || !isLiveNow(promotion) || !promotion.headline) return null;
    return promotion;
  } catch {
    return null;
  }
}

/** The first paragraph of the message, trimmed for a link preview. */
function previewDescription(promotion: Promotion): string {
  const first = promotion.body.split(/\n\s*\n/)[0]?.trim() ?? "";
  const text = first || `${promotion.headline} at ${STORE_INFO.name}.`;
  return text.length > 160 ? `${text.slice(0, 157).trimEnd()}...` : text;
}

/**
 * Social previews: pasting this link shows the offer's own headline, message and poster.
 * An ended or unknown offer gets a noindex page so old links do not show a stale preview.
 */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const promotion = await loadLiveOffer(id);
  if (!promotion) {
    return { title: "Offer", robots: { index: false, follow: false } };
  }

  const description = previewDescription(promotion);
  const image = promotion.heroImageUrl ? socialImageUrl(promotion.heroImageUrl) : null;
  const url = `/offers/${promotion.id}`;
  const images = image ? [{ url: image, width: 1200, height: 630, alt: promotion.headline }] : undefined;

  return {
    title: promotion.headline,
    description,
    openGraph: {
      type: "website",
      url,
      siteName: STORE_INFO.name,
      title: promotion.headline,
      description,
      images,
    },
    twitter: {
      card: image ? "summary_large_image" : "summary",
      title: promotion.headline,
      description,
      images: image ? [image] : undefined,
    },
  };
}

export default async function OfferPage({ params }: Props) {
  const { id } = await params;
  const promotion = await loadLiveOffer(id);

  return (
    <main className="bg-surface">
      <div className="mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-14">
        {promotion ? (
          <OfferCard offer={promotion} showShare />
        ) : (
          <div className="rounded-3xl border border-dashed border-[#DED9D0] bg-white px-6 py-20 text-center">
            <p className="font-display text-xl font-bold text-ink">This offer has ended</p>
            <p className="mt-2 text-sm text-ink-muted">Browse the latest arrivals while you are here.</p>
            <Link
              href="/shop"
              className="mt-7 inline-flex h-11 items-center rounded-full bg-ink px-7 text-sm font-semibold text-white transition hover:bg-[#2A2A2A]"
            >
              Shop now
            </Link>
          </div>
        )}
      </div>
    </main>
  );
}
