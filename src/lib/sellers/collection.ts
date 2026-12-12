import "server-only";
import { getAdminDb } from "@/lib/firebase/admin";
import { isResolved } from "@/lib/sellers/order-completion";
import type { Order, SellerDelivery } from "@/types/store";

export class CollectionError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

/**
 * Admin confirms that a seller's goods are checked in at the collection centre.
 * Only goods the seller has marked "delivered to collection centre" can be collected.
 */
export async function markSellerCollected(orderId: string, sellerId: string): Promise<void> {
  const db = getAdminDb();
  if (!db) throw new CollectionError("Firebase is not configured.", 503);

  const ref = db.collection("orders").doc(orderId);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new CollectionError("Order not found.", 404);
    const order = { ...(snap.data() as Omit<Order, "id">), id: snap.id } as Order;
    if (!order.sellerIds?.includes(sellerId)) throw new CollectionError("This seller is not on this order.", 404);

    const previous = order.sellerDeliveries?.[sellerId];
    if (previous?.status !== "at_collection_centre") {
      throw new CollectionError("The seller has not delivered these goods to the collection centre yet.", 409);
    }

    const now = new Date().toISOString();
    const delivery: SellerDelivery = {
      status: "collected",
      history: [...previous.history, { status: "collected", note: "Checked in at the collection centre.", timestamp: now }],
      updatedAt: now,
    };
    const deliveries = { ...order.sellerDeliveries, [sellerId]: delivery };
    const allResolved = order.sellerIds.every((id) => isResolved(deliveries[id]?.status));

    tx.update(ref, {
      [`sellerDeliveries.${sellerId}`]: delivery,
      ...(allResolved && !order.deliveredAt ? { deliveredAt: now } : {}),
    });
  });
}
