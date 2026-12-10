import "server-only";
import { TRACKING_STAGE_LABELS } from "@/lib/constants/store";
import { getAdminDb } from "@/lib/firebase/admin";
import { CheckoutError } from "@/lib/checkout/create-order";
import type {
  CarrierInfo,
  Order,
  PaymentStatus,
  TrackingEvent,
  TrackingStatus,
} from "@/types/store";

export type OrderUpdate =
  | { type: "payment"; paymentStatus: PaymentStatus }
  | {
      type: "checkpoint";
      status: TrackingStatus;
      location: string;
      note?: string;
      estimatedDelivery?: string;
      carrierInfo?: CarrierInfo;
    };

/**
 * Applies an admin update (payment status or tracking checkpoint) to an order
 * inside a transaction. Only the server writes to `orders`.
 */
export async function updateOrder(orderId: string, update: OrderUpdate): Promise<Order> {
  const db = getAdminDb();
  if (!db) throw new CheckoutError("Firebase is not configured.", 503);

  const ref = db.collection("orders").doc(orderId);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new CheckoutError("Order not found.", 404);

    const order = { ...(snap.data() as Omit<Order, "id">), id: snap.id } as Order;
    const now = new Date().toISOString();
    let next: Order;

    if (update.type === "payment") {
      next = {
        ...order,
        paymentStatus: update.paymentStatus,
        paidAt: update.paymentStatus === "paid" && !order.paidAt ? now : order.paidAt,
        updatedAt: now,
      };
    } else {
      const event: TrackingEvent = {
        status: update.status,
        title: TRACKING_STAGE_LABELS[update.status],
        location: update.location,
        note: update.note?.trim() || undefined,
        timestamp: now,
      };
      next = {
        ...order,
        trackingStatus: update.status,
        currentLocation: update.location,
        estimatedDelivery:
          update.estimatedDelivery !== undefined ? update.estimatedDelivery : order.estimatedDelivery,
        carrierInfo: update.carrierInfo
          ? { ...order.carrierInfo, ...update.carrierInfo }
          : order.carrierInfo,
        trackingHistory: [event, ...order.trackingHistory],
        updatedAt: now,
      };
    }

    // Firestore rejects undefined values, so drop them before writing.
    const cleaned = Object.fromEntries(
      Object.entries(next).filter(([key, v]) => key !== "id" && v !== undefined),
    );
    tx.set(ref, cleaned);
    return next;
  });
}
