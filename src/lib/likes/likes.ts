import "server-only";
import { getAdminDb } from "@/lib/firebase/admin";
import type { Product } from "@/types/store";

export class LikeError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export interface LikeResult {
  liked: boolean;
  likeTotal: number;
}

/**
 * Sets a user's like on a product and keeps the product's real like count in
 * step, inside one transaction. Repeating the same state changes nothing.
 */
export async function setProductLike(
  uid: string,
  productId: string,
  liked: boolean,
): Promise<LikeResult> {
  const db = getAdminDb();
  if (!db) throw new LikeError("Firebase is not configured.", 503);

  const productRef = db.collection("products").doc(productId);
  const likeRef = db.collection("users").doc(uid).collection("likes").doc(productId);

  return db.runTransaction(async (tx) => {
    const [productSnap, likeSnap] = await Promise.all([
      tx.get(productRef),
      tx.get(likeRef),
    ]);

    const data = productSnap.data() as
      | { isPublished?: boolean; likeCount?: number; likeBoost?: number }
      | undefined;
    if (!productSnap.exists || !data || data.isPublished !== true) {
      throw new LikeError("Product not found.", 404);
    }

    const boost = data.likeBoost ?? 0;
    const currentCount = data.likeCount ?? 0;
    const alreadyLiked = likeSnap.exists;

    if (alreadyLiked === liked) {
      return { liked, likeTotal: boost + currentCount };
    }

    const nextCount = Math.max(0, currentCount + (liked ? 1 : -1));
    if (liked) {
      tx.set(likeRef, { productId, createdAt: new Date().toISOString() });
    } else {
      tx.delete(likeRef);
    }
    tx.update(productRef, { likeCount: nextCount });

    return { liked, likeTotal: boost + nextCount };
  });
}

/** All published products this user has liked, most recently liked first. */
export async function getLikedProducts(uid: string): Promise<Product[]> {
  const db = getAdminDb();
  if (!db) throw new LikeError("Firebase is not configured.", 503);

  const likesSnap = await db
    .collection("users")
    .doc(uid)
    .collection("likes")
    .orderBy("createdAt", "desc")
    .get();
  const ids = likesSnap.docs.map((d) => d.id);
  if (ids.length === 0) return [];

  const productSnaps = await db.getAll(
    ...ids.map((id) => db.collection("products").doc(id)),
  );

  return productSnaps
    .filter((snap) => snap.exists && snap.get("isPublished") === true)
    .map((snap) => ({ ...(snap.data() as Omit<Product, "id">), id: snap.id }) as Product);
}
