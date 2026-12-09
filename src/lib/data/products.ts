import "server-only";
import { unstable_cache } from "next/cache";
import { MOCK_PRODUCTS } from "@/data/mock-catalog";
import { getAdminDb } from "@/lib/firebase/admin";
import type { Product } from "@/types/store";

export const PRODUCTS_COLLECTION = "products";

/**
 * How long reads are cached before Firestore is hit again. Longer means fewer
 * reads (important on the free Spark plan) but product edits take this long to
 * appear on the storefront.
 */
const PRODUCTS_TTL_SECONDS = 1800;

async function fetchPublishedProducts(): Promise<Product[]> {
  const db = getAdminDb();
  if (!db) return MOCK_PRODUCTS.filter((p) => p.isPublished);

  const snapshot = await db
    .collection(PRODUCTS_COLLECTION)
    .where("isPublished", "==", true)
    .get();

  return snapshot.docs
    .map((doc) => ({ ...(doc.data() as Omit<Product, "id">), id: doc.id }) as Product)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/**
 * All published products, newest first. Reads from Firestore when Admin
 * credentials are configured; otherwise returns the typed mock catalog.
 * Cached so every page render does not re-read the whole collection
 * (Firestore free-tier read quota is easy to exhaust in dev).
 */
export const getPublishedProducts = unstable_cache(
  fetchPublishedProducts,
  ["published-products"],
  { revalidate: PRODUCTS_TTL_SECONDS },
);

async function fetchPublishedProductBySlug(
  slug: string,
): Promise<Product | undefined> {
  const db = getAdminDb();
  if (!db) {
    return MOCK_PRODUCTS.find((p) => p.isPublished && p.slug === slug);
  }

  const snapshot = await db
    .collection(PRODUCTS_COLLECTION)
    .where("slug", "==", slug)
    .where("isPublished", "==", true)
    .limit(1)
    .get();

  const doc = snapshot.docs[0];
  if (!doc) return undefined;
  return { ...(doc.data() as Omit<Product, "id">), id: doc.id } as Product;
}

/** Cached per slug, so repeat views of the same product cost no reads. */
export async function getPublishedProductBySlug(
  slug: string,
): Promise<Product | undefined> {
  return unstable_cache(
    () => fetchPublishedProductBySlug(slug),
    ["published-product", slug],
    { revalidate: PRODUCTS_TTL_SECONDS },
  )();
}
