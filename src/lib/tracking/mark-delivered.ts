import "server-only";
import { getAdminDb } from "@/lib/firebase/admin";
import { applyStage } from "@/lib/tracking/apply-stage";
import { notifyOrderStage } from "@/lib/notifications/events";
import { stateName } from "@/lib/constants/nigeria-states";
import type { Order } from "@/types/store";

export class DeliveredError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

/**
 * Moves an order that is out for delivery to Delivered and starts its 3-day confirmation window
 * (deliveredAt). Called by the admin's Delivered button and by the buyer's "I received" button.
 * Already-delivered orders are returned unchanged.
 */
export async function markOrderDelivered(orderId: string, location?: string): Promise<void> {
  const db = getAdminDb();
  if (!db) throw new DeliveredError("Firebase is not configured.", 503);

  const ref = db.collection("orders").doc(orderId);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new DeliveredError("Order not found.", 404);
    const order = { ...(snap.data() as Omit<Order, "id">), id: snap.id } as Order;

    if (order.trackingStatus === "delivered" || order.completedAt) return;
    if (order.trackingStatus !== "out_for_delivery") {
      throw new DeliveredError("Only orders that are out for delivery can be marked delivered.", 409);
    }

    const timestamp = new Date().toISOString();
    const next = applyStage(
      order,
      "delivered",
      location ?? `Delivered to customer in ${stateName(order.deliveryState)}`,
      timestamp,
    );
    tx.update(ref, {
      trackingStatus: next.trackingStatus,
      currentLocation: next.currentLocation,
      trackingHistory: next.trackingHistory,
      deliveredAt: order.deliveredAt ?? timestamp,
      updatedAt: timestamp,
    });
  });
  await notifyOrderStage(orderId, "delivered").catch(() => undefined);
}
