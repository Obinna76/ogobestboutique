import type { MetadataRoute } from "next";
import { CATEGORIES } from "@/lib/constants/store";
import { getPublishedProducts } from "@/lib/data/products";
import { listApprovedShops } from "@/lib/sellers/shops";
import { listLivePromotions } from "@/lib/promotions/promotions";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://ogobestboutique.com.ng";

export const revalidate = 3600;

/** Public pages only: home, shop, categories, products, shops, offers and the policy pages. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const staticPages = ["", "/shop", "/offers", "/visit-us", "/privacy", "/terms", "/returns"].map((path) => ({
    url: `${siteUrl}${path}`,
    lastModified: now,
  }));

  const categoryPages = CATEGORIES.map((c) => ({ url: `${siteUrl}/shop?category=${c.slug}`, lastModified: now }));

  const [products, shops, offers] = await Promise.all([
    getPublishedProducts().catch(() => []),
    listApprovedShops().catch(() => []),
    listLivePromotions().catch(() => []),
  ]);

  return [
    ...staticPages,
    ...categoryPages,
    ...products.map((p) => ({
      url: `${siteUrl}/shop/product/${p.slug}`,
      lastModified: new Date(p.updatedAt || p.createdAt),
    })),
    ...shops.map((s) => ({ url: `${siteUrl}/seller/${s.slug}`, lastModified: now })),
    ...offers.map((o) => ({ url: `${siteUrl}/offers/${o.id}`, lastModified: new Date(o.banner.startsAt ?? now) })),
  ];
}
