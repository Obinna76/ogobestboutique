import "server-only";
import { randomUUID } from "node:crypto";
import { getAdminDb } from "@/lib/firebase/admin";
import { isResolved } from "@/lib/sellers/order-completion";
import type { Order, OrderItem, OrderRefund, Product, SellerDelivery } from "@/types/store";

/** Hours a seller has, from payment, to mark their items delivered. */
export const DELIVERY_DEADLINE_HOURS = 48;

export function deliveryDeadlineFor(paidAt: string): string {
  return new Date(Date.parse(paidAt) + DELIVERY_DEADLINE_HOURS * 60 * 60 * 1000).toISOString();
}

/**
 * Cancels sellers' items that were not delivered within 48 hours of payment.
 * Restores their stock and opens a refund for paid orders. Safe to run twice.
 * Returns how many orders were changed.
 */
export async function cancelOverdueSellerItems(now: Date = new Date()): Promise<number> {
  const db = getAdminDb();
  if (!db) return 0;

  // Orders paid before this moment are past their 48-hour deadline.
  const cutoff = new Date(now.getTime() - DELIVERY_DEADLINE_HOURS * 60 * 60 * 1000).toISOString();
  const snapshot = await db.collection("orders").where("paidAt", "<=", cutoff).get();

  let changed = 0;
  for (const doc of snapshot.docs) {
    const data = doc.data() as Partial<Order>;
    if (!data.sellerIds?.length) continue;
    const overdue = data.sellerIds.filter((id) => !isResolved(data.sellerDeliveries?.[id]?.status));
    if (overdue.length === 0) continue;
    try {
      await cancelInTransaction(doc.id, overdue, cutoff, now);
      changed += 1;
    } catch {
      // Order changed since the query; the next run will look at it again.
    }
  }
  return changed;
}

async function cancelInTransaction(orderId: string, sellerIds: string[], cutoff: string, now: Date): Promise<void> {
  const db = getAdminDb();
  if (!db) return;
  const orderRef = db.collection("orders").doc(orderId);

  await db.runTransaction(async (tx) => {
    const snap = await tx.get(orderRef);
    if (!snap.exists) return;
    const order = { ...(snap.data() as Omit<Order, "id">), id: snap.id } as Order;
    if (!order.paidAt || order.paidAt > cutoff) return;

    const stillOverdue = sellerIds.filter((id) => !isResolved(order.sellerDeliveries?.[id]?.status));
    if (stillOverdue.length === 0) return;

    const productIds = [...new Set(order.items.filter((i) => stillOverdue.includes(i.sellerId ?? "")).map((i) => i.productId))];
    const productSnaps = await Promise.all(productIds.map((id) => tx.get(db.collection("products").doc(id))));
    const products = new Map<string, Product>(
      productSnaps.filter((s) => s.exists).map((s) => [s.id, { ...(s.data() as Omit<Product, "id">), id: s.id }]),
    );

    const nowIso = now.toISOString();
    const deliveries: Record<string, SellerDelivery> = { ...order.sellerDeliveries };
    const refunds: OrderRefund[] = [...(order.refunds ?? [])];

    for (const sellerId of stillOverdue) {
      const previous = deliveries[sellerId];
      deliveries[sellerId] = {
        status: "cancelled",
        history: [
          ...(previous?.history ?? []),
          { status: "cancelled", note: "Missed the 48-hour delivery deadline.", timestamp: nowIso },
        ],
        updatedAt: nowIso,
      };

      const items = order.items.filter((i) => i.sellerId === sellerId);
      const amountKobo = items.reduce((sum, i) => sum + i.unitPriceKobo * i.quantity, 0);
      if (order.paymentStatus === "paid" && amountKobo > 0) {
        refunds.push({
          id: randomUUID(),
          sellerId,
          amountKobo,
          status: "awaiting_bank_details",
          reason: "Seller did not deliver within 48 hours.",
          createdAt: nowIso,
          updatedAt: nowIso,
        });
      }
      restoreStock(items, products);
    }

    // Write back the stock for every product we changed.
    for (const product of products.values()) {
      tx.update(db.collection("products").doc(product.id), { variants: product.variants, updatedAt: nowIso });
    }

    const allResolved = order.sellerIds!.every((id) => isResolved(deliveries[id]?.status));
    tx.update(orderRef, {
      sellerDeliveries: deliveries,
      refunds,
      ...(allResolved && !order.deliveredAt ? { deliveredAt: nowIso } : {}),
      updatedAt: nowIso,
    });
  });
}

/** Puts cancelled quantities back into stock, by product and SKU. */
function restoreStock(items: OrderItem[], products: Map<string, Product>) {
  for (const item of items) {
    const product = products.get(item.productId);
    if (!product) continue;
    product.variants = product.variants.map((v) =>
      v.sku === item.sku ? { ...v, stock: v.stock + item.quantity } : v,
    );
  }
}
