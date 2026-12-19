import "server-only";
import { TRACKING_STAGE_LABELS } from "@/lib/constants/store";
import { getAdminDb } from "@/lib/firebase/admin";
import { notifyOrderPaid } from "@/lib/notifications/events";
import type { Order, Product, ProductVariant, TrackingEvent } from "@/types/store";

function requireDb() {
  const db = getAdminDb();
  if (!db) throw new Error("Firebase is not configured.");
  return db;
}

export async function getOrder(orderId: string): Promise<Order | null> {
  const snap = await requireDb().collection("orders").doc(orderId).get();
  if (!snap.exists) return null;
  return { ...(snap.data() as Omit<Order, "id">), id: snap.id } as Order;
}

/**
 * Marks a Paystack-verified order as paid and moves it to "payment confirmed".
 * Idempotent: an already-paid order is returned unchanged.
 */
export async function markOrderPaid(orderId: string, reference: string): Promise<Order> {
  const db = requireDb();
  const ref = db.collection("orders").doc(orderId);
  const paid = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new Error("Order not found.");
    const order = { ...(snap.data() as Omit<Order, "id">), id: snap.id } as Order;
    if (order.paymentStatus === "paid") return order;

    const now = new Date().toISOString();
    const event: TrackingEvent = {
      status: "payment_confirmed",
      title: TRACKING_STAGE_LABELS.payment_confirmed,
      location: order.currentLocation,
      note: "Payment confirmed via Paystack.",
      timestamp: now,
    };
    const next: Order = {
      ...order,
      paymentStatus: "paid",
      paidAt: now,
      paystackReference: reference,
      trackingStatus: "payment_confirmed",
      trackingHistory: [event, ...order.trackingHistory],
      updatedAt: now,
    };
    const data = Object.fromEntries(Object.entries(next).filter(([key]) => key !== "id"));
    tx.set(ref, data);
    return next;
  });
  // Emails are sent once per order (deduplicated), and never block or fail the payment.
  await notifyOrderPaid(paid).catch(() => undefined);
  return paid;
}

/**
 * Cancels an unpaid Paystack order and returns its reserved stock. Only acts
 * while the order is still pending, so repeated calls are harmless.
 */
export async function releaseUnpaidOrder(orderId: string, reason: string): Promise<void> {
  const db = requireDb();
  const ref = db.collection("orders").doc(orderId);

  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return;
    const order = { ...(snap.data() as Omit<Order, "id">), id: snap.id } as Order;
    if (order.paymentStatus !== "pending" || order.paymentMethod !== "paystack") return;

    const productIds = Array.from(new Set(order.items.map((item) => item.productId)));
    const productSnaps = await Promise.all(
      productIds.map((id) => tx.get(db.collection("products").doc(id))),
    );

    const now = new Date().toISOString();
    productSnaps.forEach((productSnap, index) => {
      if (!productSnap.exists) return;
      const product = productSnap.data() as Product;
      const variants: ProductVariant[] = product.variants.map((variant) => {
        const returned = order.items
          .filter((item) => item.productId === productIds[index] && item.sku === variant.sku)
          .reduce((sum, item) => sum + item.quantity, 0);
        return returned > 0 ? { ...variant, stock: variant.stock + returned } : variant;
      });
      tx.update(productSnap.ref, { variants, updatedAt: now });
    });

    const event: TrackingEvent = {
      status: "cancelled",
      title: TRACKING_STAGE_LABELS.cancelled,
      location: order.currentLocation,
      note: reason,
      timestamp: now,
    };
    tx.update(ref, {
      paymentStatus: "failed",
      trackingStatus: "cancelled",
      trackingHistory: [event, ...order.trackingHistory],
      updatedAt: now,
    });
  });
}
