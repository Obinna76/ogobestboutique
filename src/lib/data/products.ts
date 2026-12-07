import "server-only";
import { MOCK_PRODUCTS } from "@/data/mock-catalog";
import { getAdminDb } from "@/lib/firebase/admin";
import type { Product } from "@/types/store";

export const PRODUCTS_COLLECTION = "products";

/**
 * All published products, newest first. Reads from Firestore when Admin
 * credentials are configured; otherwise returns the typed mock catalog.
 */
export async function getPublishedProducts(): Promise<Product[]> {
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

export async function getPublishedProductBySlug(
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
