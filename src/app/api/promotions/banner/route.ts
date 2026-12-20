import { NextResponse } from "next/server";
import { activeBanner } from "@/lib/promotions/promotions";

export const dynamic = "force-dynamic";

/** Public: the storefront banner that is live right now, or null. Only the fields the banner needs. */
export async function GET() {
  try {
    const promotion = await activeBanner();
    const body = promotion
      ? {
          id: promotion.id,
          text: promotion.banner.text,
          ctaLabel: promotion.ctaLabel,
          ctaUrl: promotion.ctaUrl,
        }
      : null;
    return NextResponse.json({ banner: body }, { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } });
  } catch {
    return NextResponse.json({ banner: null });
  }
}
