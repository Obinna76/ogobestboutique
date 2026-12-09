import "server-only";
import { getAdminDb } from "@/lib/firebase/admin";
import { CheckoutError } from "@/lib/checkout/create-order";

/** Deletes one order. Only the server deletes orders; the client rules block it. */
export async function deleteOrder(orderId: string): Promise<void> {
  const db = getAdminDb();
  if (!db) throw new CheckoutError("Firebase is not configured.", 503);

  const ref = db.collection("orders").doc(orderId);
  const snap = await ref.get();
  if (!snap.exists) throw new CheckoutError("Order not found.", 404);
  await ref.delete();
}

/** Deletes every order in batches of 400. Returns how many were removed. */
export async function deleteAllOrders(): Promise<number> {
  const db = getAdminDb();
  if (!db) throw new CheckoutError("Firebase is not configured.", 503);

  let removed = 0;
  for (;;) {
    const snap = await db.collection("orders").limit(400).get();
    if (snap.empty) break;
    const batch = db.batch();
    snap.docs.forEach((doc) => batch.delete(doc.ref));
    await batch.commit();
    removed += snap.size;
  }
  return removed;
}
