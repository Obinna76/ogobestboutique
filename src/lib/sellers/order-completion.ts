import "server-only";
import { findOrderByCodeAndPhone } from "@/lib/checkout/lookup-order";
import { getAdminDb } from "@/lib/firebase/admin";
import { payOutOrder } from "@/lib/payouts/payouts";
import { markOrderDelivered } from "@/lib/tracking/mark-delivered";
import type { Order, SellerDeliveryStatus, SellerSettlement } from "@/types/store";

/**
 * A seller's part is finished once OgoBest has collected the goods (or it was delivered
 * under the old flow), or the items were cancelled for missing the deadline.
 */
export function isResolved(status: SellerDeliveryStatus | undefined): boolean {
  return status === "collected" || status === "delivered" || status === "cancelled";
}

/**
 * Handed over for the delivery deadline: the goods reached the centre. Any step after
 * "packed" counts, including the older statuses kept on past orders.
 */
export function isHandedOver(status: SellerDeliveryStatus | undefined): boolean {
  return status !== undefined && status !== "awaiting_packing" && status !== "packed";
}

/** Days after every seller has delivered before the order closes without the customer's confirmation. */
export const AUTO_COMPLETE_DAYS = 3;

export class OrderCompletionError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

function requireDb() {
  const db = getAdminDb();
  if (!db) throw new OrderCompletionError("Firebase is not configured.", 503);
  return db;
}

/**
 * Closes an order for payouts in one transaction. Safe to run twice: an order
 * that is already completed is returned unchanged.
 */
async function completeOrder(orderId: string, by: "customer" | "auto", dueBefore?: string): Promise<Order> {
  const db = requireDb();
  const ref = db.collection("orders").doc(orderId);

  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new OrderCompletionError("Order not found.", 404);
    const order = { ...(snap.data() as Omit<Order, "id">), id: snap.id } as Order;

    if (order.completedAt) return order;
    if (!order.sellerIds?.length) {
      throw new OrderCompletionError("This order has no seller items to pay out.", 409);
    }
    if (order.paymentStatus !== "paid") {
      throw new OrderCompletionError("Payment must be confirmed before the order can be completed.", 409);
    }
    const allDelivered = order.sellerIds.every((id) => isResolved(order.sellerDeliveries?.[id]?.status));
    if (!allDelivered || !order.deliveredAt) {
      throw new OrderCompletionError("Every seller must mark their part delivered first.", 409);
    }
    if (dueBefore && order.deliveredAt > dueBefore) {
      throw new OrderCompletionError("The confirmation window has not ended yet.", 409);
    }

    // Read every seller's commission rate before writing anything.
    const sellerSnaps = await Promise.all(order.sellerIds.map((id) => tx.get(db.collection("sellers").doc(id))));
    const commissionBySeller = new Map<string, number>(
      sellerSnaps.map((s) => [s.id, (s.data()?.commissionPercent as number | undefined) ?? 0]),
    );

    const now = new Date().toISOString();
    const grossBySeller = new Map<string, number>();
    for (const item of order.items) {
      if (!item.sellerId) continue;
      grossBySeller.set(item.sellerId, (grossBySeller.get(item.sellerId) ?? 0) + item.unitPriceKobo * item.quantity);
    }

    const settlements: Record<string, SellerSettlement> = {};
    for (const sellerId of order.sellerIds) {
      // Cancelled sellers are not paid, even though their items were in the order.
      const cancelled = order.sellerDeliveries?.[sellerId]?.status === "cancelled";
      const grossKobo = cancelled ? 0 : (grossBySeller.get(sellerId) ?? 0);
      const commissionPercent = commissionBySeller.get(sellerId) ?? 0;
      const commissionKobo = Math.round((grossKobo * commissionPercent) / 100);
      settlements[sellerId] = {
        grossKobo,
        commissionPercent,
        commissionKobo,
        netKobo: grossKobo - commissionKobo,
        status: "ready_for_payout",
        readyAt: now,
      };
    }

    tx.update(ref, {
      completedAt: now,
      completedBy: by,
      sellerSettlements: settlements,
      updatedAt: now,
    });
    return { ...order, completedAt: now, completedBy: by, sellerSettlements: settlements, updatedAt: now };
  });
}

/**
 * Starts the automatic payouts for a closed order. A payout problem is logged and retried by the
 * daily job; it never undoes the completed order.
 */
async function startPayouts(orderId: string): Promise<void> {
  try {
    await payOutOrder(orderId);
  } catch (error) {
    console.error("[payouts]", orderId, error);
  }
}

/** The customer taps Received. Needs the order code and checkout phone number. */
export async function confirmReceivedByCustomer(orderCode: string, phone: string): Promise<Order> {
  const order = await findOrderByCodeAndPhone(orderCode, phone);
  if (!order) throw new OrderCompletionError("Order not found.", 404);
  // Receiving the goods is the delivery: a package still out for delivery is marked delivered first.
  if (order.trackingStatus === "out_for_delivery") {
    await markOrderDelivered(order.id, "Received by customer");
  }
  const completed = await completeOrder(order.id, "customer");
  await startPayouts(order.id);
  return completed;
}

/** Daily job: closes orders that have waited the full window with no confirmation. Returns how many closed. */
export async function completeDueOrders(now: Date = new Date()): Promise<number> {
  const cutoffMs = now.getTime() - AUTO_COMPLETE_DAYS * 24 * 60 * 60 * 1000;
  const dueBefore = new Date(cutoffMs).toISOString();
  const snapshot = await requireDb().collection("orders").where("deliveredAt", "<=", dueBefore).get();

  let completed = 0;
  for (const doc of snapshot.docs) {
    const data = doc.data() as Partial<Order>;
    if (data.completedAt || !data.sellerIds?.length) continue;
    try {
      await completeOrder(doc.id, "auto", dueBefore);
      completed += 1;
      await startPayouts(doc.id);
    } catch {
      // Skip orders that changed since the query; the next run will pick them up.
    }
  }
  return completed;
}
