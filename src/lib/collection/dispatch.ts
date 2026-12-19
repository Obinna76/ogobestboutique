import "server-only";
import { getAdminDb } from "@/lib/firebase/admin";
import { stateName } from "@/lib/constants/nigeria-states";
import { applyStage } from "@/lib/tracking/apply-stage";
import { notifyOrderStage } from "@/lib/notifications/events";
import type { Order } from "@/types/store";

export class PackageError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

/**
 * One package from an in-transit bucket goes out for delivery to the buyer.
 * Only packages already dispatched in a bucket, and not yet out, can be moved.
 */
export async function markPackageOutForDelivery(orderId: string, sellerId: string): Promise<void> {
  const db = getAdminDb();
  if (!db) throw new PackageError("Firebase is not configured.", 503);

  const ref = db.collection("orders").doc(orderId);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new PackageError("Order not found.", 404);
    const order = { ...(snap.data() as Omit<Order, "id">), id: snap.id } as Order;

    // Bucket packages are in transit once dispatched; same-state packages once a rider has picked them up.
    const inTransit = !!order.dispatchedBuckets?.[sellerId] || !!order.shopPickups?.[sellerId]?.pickedUpAt;
    if (!inTransit) {
      throw new PackageError("This package is not in transit yet.", 409);
    }
    if (order.outForDelivery?.[sellerId]) {
      throw new PackageError("This package is already out for delivery.", 409);
    }

    const timestamp = new Date().toISOString();
    const outForDelivery = { ...order.outForDelivery, [sellerId]: timestamp };
    const next = applyStage(
      { ...order, outForDelivery },
      "out_for_delivery",
      `Out for delivery in ${stateName(order.deliveryState)}`,
      timestamp,
    );

    tx.update(ref, {
      outForDelivery,
      trackingStatus: next.trackingStatus,
      currentLocation: next.currentLocation,
      trackingHistory: next.trackingHistory,
      updatedAt: next.updatedAt,
    });
  });
  await notifyOrderStage(orderId, "out_for_delivery").catch(() => undefined);
}
