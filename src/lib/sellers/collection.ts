import "server-only";
import { getAdminDb } from "@/lib/firebase/admin";
import { isResolved } from "@/lib/sellers/order-completion";
import { applyStage } from "@/lib/tracking/apply-stage";
import { COLLECTION_CENTERS_COLLECTION } from "@/lib/collection/centers";
import { lagosDateKey, nextDeliveryKey, normaliseDeliveryDays } from "@/lib/collection/schedule";
import { IN_TRANSIT_SAME_STATE_LOCATION, isSameStateOrder } from "@/lib/tracking/stage-path";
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
 * When every seller's goods are in, the order moves to "packed" automatically;
 * same-state orders then move on to "in transit" straight away.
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
    // Reads come before writes: the buyer's state decides which delivery day the package waits for.
    const centerSnap = order.deliveryState && !order.sameStateDelivery
      ? await tx.get(db.collection(COLLECTION_CENTERS_COLLECTION).doc(order.deliveryState))
      : null;

    const previous = order.sellerDeliveries?.[sellerId];
    if (previous?.status !== "at_collection_centre") {
      throw new CollectionError("The seller has not delivered these goods to the collection centre yet.", 409);
    }

    const now = new Date().toISOString();
    const days = normaliseDeliveryDays(centerSnap?.data()?.deliveryDays);
    const bucketDate = nextDeliveryKey(days, lagosDateKey(new Date(now)), true) ?? undefined;
    const delivery: SellerDelivery = {
      status: "collected",
      history: [...previous.history, { status: "collected", note: "Checked in at the collection centre.", timestamp: now }],
      updatedAt: now,
      ...(bucketDate && !order.sameStateDelivery ? { bucketDate } : {}),
    };
    const deliveries = { ...order.sellerDeliveries, [sellerId]: delivery };
    const allResolved = order.sellerIds.every((id) => isResolved(deliveries[id]?.status));

    let advanced: Order = { ...order, sellerDeliveries: deliveries };
    const withDeliveries = advanced;
    if (allResolved) {
      advanced = applyStage(advanced, "packed", "Packed at OgoBest Boutique", now);
      if (isSameStateOrder(order)) {
        advanced = applyStage(advanced, "in_transit", IN_TRANSIT_SAME_STATE_LOCATION, now);
      }
    }
    const trackingChanged = advanced !== withDeliveries;

    tx.update(ref, {
      [`sellerDeliveries.${sellerId}`]: delivery,
      ...(allResolved && !order.deliveredAt ? { deliveredAt: now } : {}),
      ...(trackingChanged
        ? {
            trackingStatus: advanced.trackingStatus,
            currentLocation: advanced.currentLocation,
            trackingHistory: advanced.trackingHistory,
            updatedAt: advanced.updatedAt,
          }
        : {}),
    });
  });
}
