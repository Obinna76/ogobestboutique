import "server-only";
import { randomUUID } from "node:crypto";
import type { Transaction } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";
import { notifyRefundsOwed } from "@/lib/notifications/events";
import { isHandedOver, isResolved } from "@/lib/sellers/order-completion";
import type { Order, OrderItem, OrderRefund, Product, SellerDelivery } from "@/types/store";

/** Hours a seller has, from payment, to hand over items when the buyer is in the seller's state. */
export const SAME_STATE_DEADLINE_HOURS = 24;
/** Hours a seller has, from payment, to hand over items when the buyer is in another state. */
export const OTHER_STATE_DEADLINE_HOURS = 72;

const HOUR_MS = 60 * 60 * 1000;

/** 24 hours if the buyer is in the seller's state, otherwise 72 hours. */
export function deadlineHoursFor(sellerState: string | undefined, deliveryState: string | undefined): number {
  return sellerState && deliveryState && sellerState === deliveryState
    ? SAME_STATE_DEADLINE_HOURS
    : OTHER_STATE_DEADLINE_HOURS;
}

export function deliveryDeadlineFor(paidAt: string, hours: number): string {
  return new Date(Date.parse(paidAt) + hours * HOUR_MS).toISOString();
}

/**
 * Same-state: "handed over" means packed, since a rider collects from the shop.
 * Other states: the goods must reach the collection centre.
 */
function handedOverFor(order: Order, sellerId: string): boolean {
  const status = order.sellerDeliveries?.[sellerId]?.status;
  if (order.sameStateDelivery === true) return status !== undefined && status !== "awaiting_packing";
  return isHandedOver(status);
}

/** Sellers in this order whose items are still not handed over and whose deadline has passed. */
function overdueSellers(order: Order, sellerStates: Map<string, string | undefined>, now: Date): string[] {
  if (!order.paidAt) return [];
  return (order.sellerIds ?? []).filter((id) => {
    if (handedOverFor(order, id)) return false;
    const hours = deadlineHoursFor(sellerStates.get(id), order.deliveryState);
    return now.getTime() >= Date.parse(order.paidAt!) + hours * HOUR_MS;
  });
}

async function loadSellerStates(
  db: NonNullable<ReturnType<typeof getAdminDb>>,
  sellerIds: string[],
): Promise<Map<string, string | undefined>> {
  const snaps = await Promise.all(sellerIds.map((id) => db.collection("sellers").doc(id).get()));
  return new Map(snaps.map((s) => [s.id, (s.data()?.state as string | undefined) ?? undefined]));
}

/**
 * Cancels sellers' items that were not handed over at a collection centre by their deadline
 * (24h same state, 72h other state, from payment). Restores stock and opens a refund for
 * paid orders. Safe to run twice. Returns how many orders were changed.
 */
export async function cancelOverdueSellerItems(now: Date = new Date()): Promise<number> {
  const db = getAdminDb();
  if (!db) return 0;

  // The shortest deadline is 24 hours, so only orders paid before this can be overdue.
  const cutoff = new Date(now.getTime() - SAME_STATE_DEADLINE_HOURS * HOUR_MS).toISOString();
  const snapshot = await db.collection("orders").where("paidAt", "<=", cutoff).get();

  let changed = 0;
  for (const doc of snapshot.docs) {
    const data = { ...(doc.data() as Omit<Order, "id">), id: doc.id } as Order;
    if (!data.sellerIds?.length) continue;
    const sellerStates = await loadSellerStates(db, data.sellerIds);
    const overdue = overdueSellers(data, sellerStates, now);
    if (overdue.length === 0) continue;
    try {
      await cancelInTransaction(doc.id, now);
      changed += 1;
      // Tells the customer about the refund. Never blocks the cancellation.
      await notifyRefundsOwed(doc.id, now).catch(() => undefined);
    } catch {
      // Order changed since the query; the next run will look at it again.
    }
  }
  return changed;
}

async function cancelInTransaction(orderId: string, now: Date): Promise<void> {
  const db = getAdminDb();
  if (!db) return;
  const orderRef = db.collection("orders").doc(orderId);

  await db.runTransaction(async (tx) => {
    const snap = await tx.get(orderRef);
    if (!snap.exists) return;
    const order = { ...(snap.data() as Omit<Order, "id">), id: snap.id } as Order;
    if (!order.paidAt || !order.sellerIds?.length) return;

    const sellerStates = await loadSellerStatesInTransaction(db, order.sellerIds, tx);
    const stillOverdue = overdueSellers(order, sellerStates, now);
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
      const hours = deadlineHoursFor(sellerStates.get(sellerId), order.deliveryState);
      deliveries[sellerId] = {
        status: "cancelled",
        history: [
          ...(previous?.history ?? []),
          { status: "cancelled", note: `Missed the ${hours}-hour deadline to hand over at a collection centre.`, timestamp: nowIso },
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
          reason: `Seller did not hand over items at a collection centre within ${hours} hours.`,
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

/** Reads seller states inside a transaction, so the deadline check uses the same snapshot as the write. */
async function loadSellerStatesInTransaction(
  db: NonNullable<ReturnType<typeof getAdminDb>>,
  sellerIds: string[],
  tx: Transaction,
): Promise<Map<string, string | undefined>> {
  const snaps = await Promise.all(sellerIds.map((id) => tx.get(db.collection("sellers").doc(id))));
  return new Map(snaps.map((s) => [s.id, (s.data()?.state as string | undefined) ?? undefined]));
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
