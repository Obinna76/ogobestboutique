import "server-only";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";
import { OFFICER_CLAIM, OFFICERS_COLLECTION } from "@/lib/officers/officers";
import { RIDERS_COLLECTION } from "@/lib/riders/riders";
import { SELLERS_COLLECTION } from "@/lib/sellers/sellers";

function requireDb() {
  const db = getAdminDb();
  if (!db) throw new Error("Firebase is not configured.");
  return db;
}

/** Removes one custom claim from a user, if the user exists and has it. */
async function removeClaim(uid: string, claim: string): Promise<void> {
  const auth = getAdminAuth();
  if (!auth) throw new Error("Firebase is not configured.");
  const user = await auth.getUser(uid).catch(() => null);
  if (!user?.customClaims?.[claim]) return;
  const claims = { ...user.customClaims };
  delete claims[claim];
  await auth.setCustomUserClaims(uid, claims);
}

/** Deletes a rider record and removes the `rider` claim so they can no longer act as one. */
export async function deleteRiderRecord(uid: string): Promise<boolean> {
  const ref = requireDb().collection(RIDERS_COLLECTION).doc(uid);
  const snap = await ref.get();
  if (!snap.exists) return false;
  await removeClaim(uid, "rider");
  await ref.delete();
  return true;
}

/** Deletes a collection officer record and removes the officer claim. */
export async function deleteOfficerRecord(uid: string): Promise<boolean> {
  const ref = requireDb().collection(OFFICERS_COLLECTION).doc(uid);
  const snap = await ref.get();
  if (!snap.exists) return false;
  await removeClaim(uid, OFFICER_CLAIM);
  await ref.delete();
  return true;
}

/**
 * Deletes a seller and their products. A seller who appears on any order is kept,
 * because those orders, payments and refunds need the seller's record. Suspend them instead.
 */
export async function deleteSellerRecord(sellerId: string): Promise<"deleted" | "not_found" | "has_orders"> {
  const db = requireDb();
  const ref = db.collection(SELLERS_COLLECTION).doc(sellerId);
  const snap = await ref.get();
  if (!snap.exists) return "not_found";

  const orders = await db.collection("orders").where("sellerIds", "array-contains", sellerId).limit(1).get();
  if (!orders.empty) return "has_orders";

  const products = await db.collection("products").where("sellerId", "==", sellerId).get();
  for (let i = 0; i < products.docs.length; i += 450) {
    const batch = db.batch();
    products.docs.slice(i, i + 450).forEach((doc) => batch.delete(doc.ref));
    await batch.commit();
  }
  await ref.delete();
  return "deleted";
}
