import "server-only";
import { getAdminDb } from "@/lib/firebase/admin";
import { COLLECTION_CENTERS_COLLECTION } from "@/lib/collection/centers";
import { bucketKeyFor, isWaitingForBucket, normaliseDeliveryDays } from "@/lib/collection/schedule";
import { stateName } from "@/lib/constants/nigeria-states";
import { applyStage } from "@/lib/tracking/apply-stage";
import type { Order } from "@/types/store";

export class DispatchError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

/**
 * The admin sends a delivery day's bucket to transport. Every package waiting for that
 * day, for buyers in this state, is marked dispatched and the buyer's tracking moves on.
 * Each order is updated in its own transaction; an order is never dispatched twice.
 */
export async function dispatchBucket(stateId: string, bucketDate: string): Promise<{ dispatched: number }> {
  const db = getAdminDb();
  if (!db) throw new DispatchError("Firebase is not configured.", 503);

  const centerSnap = await db.collection(COLLECTION_CENTERS_COLLECTION).doc(stateId).get();
  const days = normaliseDeliveryDays(centerSnap.data()?.deliveryDays);
  if (days.length === 0) throw new DispatchError("Set this state's delivery days first.", 409);

  const now = new Date();
  const candidates = await db.collection("orders").where("deliveryState", "==", stateId).get();

  let dispatched = 0;
  for (const doc of candidates.docs) {
    const ref = doc.ref;

    const didDispatch = await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) return false;
      const order = { ...(snap.data() as Omit<Order, "id">), id: snap.id } as Order;

      const sellerIds = (order.sellerIds ?? []).filter(
        (id) => isWaitingForBucket(order, id) && bucketKeyFor(order, id, days, now) === bucketDate,
      );
      if (sellerIds.length === 0) return false;

      const timestamp = now.toISOString();
      const dispatchedBuckets = { ...order.dispatchedBuckets };
      for (const id of sellerIds) dispatchedBuckets[id] = bucketDate;

      let next: Order = { ...order, dispatchedBuckets };
      next = applyStage(next, "packed", "Packed at OgoBest Boutique", timestamp);
      next = applyStage(next, "dispatched", "Dispatched from the boutique", timestamp);
      next = applyStage(next, "in_transit", `In transit to ${stateName(stateId)}`, timestamp);

      tx.update(ref, {
        dispatchedBuckets,
        trackingStatus: next.trackingStatus,
        currentLocation: next.currentLocation,
        trackingHistory: next.trackingHistory,
        updatedAt: next.updatedAt,
      });
      return true;
    });
    if (didDispatch) dispatched++;
  }
  return { dispatched };
}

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

    if (!order.dispatchedBuckets?.[sellerId]) {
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
}
