import { NextResponse } from "next/server";
import { listLivePromotions } from "@/lib/promotions/promotions";

export const dynamic = "force-dynamic";

/**
 * Public: every promotion live on the storefront right now, newest first. The strip rotates through them.
 * With no button link, a banner points to its card on the Offers page.
 */
export async function GET() {
  try {
    const promotions = await listLivePromotions();
    const banners = promotions.map((p) => {
      // Every advert opens its own offer page, which has the button to the promotion's link.
      return {
        id: p.id,
        text: p.banner.text.trim() || p.headline,
        ctaLabel: p.ctaLabel,
        ctaUrl: `/offers/${p.id}`,
        headline: p.headline,
        message: p.body.trim().slice(0, 140),
        imageUrl: p.heroImageUrl ?? "",
      };
    });
    return NextResponse.json({ banners }, { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } });
  } catch {
    return NextResponse.json({ banners: [] });
  }
}
