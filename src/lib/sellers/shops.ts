import "server-only";
import { unstable_cache } from "next/cache";
import { getAdminDb } from "@/lib/firebase/admin";
import { SELLERS_COLLECTION } from "@/lib/sellers/sellers";
import { stateName } from "@/lib/constants/nigeria-states";
import { assignShopSlugs } from "@/lib/sellers/shop-slug";

const SHOPS_TTL_SECONDS = 300;

/** The public face of an approved shop. Contact, bank and identity fields never leave the server. */
export interface PublicShop {
  id: string;
  /** Link name: the shop's page is /seller/{slug}. */
  slug: string;
  name: string;
  imageUrl: string;
  imageAlt: string;
  location: string;
}

async function fetchApprovedShops(): Promise<PublicShop[]> {
  const db = getAdminDb();
  if (!db) return [];
  const snapshot = await db.collection(SELLERS_COLLECTION).where("status", "==", "approved").get();
  const shops = snapshot.docs
    .map((doc) => {
      const data = doc.data();
      return {
        id: doc.id,
        name: (data.businessName as string | undefined) ?? "Seller",
        imageUrl: (data.shopFrontImage?.url as string | undefined) ?? "",
        imageAlt: (data.shopFrontImage?.alt as string | undefined) ?? "",
        location: stateName(data.state as string | undefined),
      };
    })
    .filter((shop) => shop.imageUrl);
  return assignShopSlugs(shops);
}

/** Approved sellers that have a shop photo, A to Z, each with its link name. Cached for a few minutes. */
export const listApprovedShops = unstable_cache(fetchApprovedShops, ["approved-shops"], {
  revalidate: SHOPS_TTL_SECONDS,
});
