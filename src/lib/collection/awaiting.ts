import { isReadyToPack } from "@/lib/sellers/order-readiness";
import type { Order, Seller } from "@/types/store";

/** Where an outstanding order is, from the seller's side of the collection centre. */
export type OutstandingStatus = "awaiting_payment" | "awaiting_packing" | "packed";

/** An order the seller still has to bring to the collection centre (or that is waiting for payment). */
export interface OutstandingOrder {
  orderId: string;
  orderCode: string;
  sellerId: string;
  sellerName: string;
  sellerWhatsApp?: string;
  status: OutstandingStatus;
  items: string[];
}

/** The outstanding status of one seller's part of an order, or null when nothing is owed by the seller. */
export function outstandingStatusFor(order: Order, sellerId: string): OutstandingStatus | null {
  // Same-state orders never go to a collection centre; a rider collects from the shop.
  if (order.sameStateDelivery === true) return null;
  if (!isReadyToPack(order)) {
    // Only online orders still waiting for money. Failed or refunded payments are not outstanding.
    return order.paymentStatus === "pending" || order.paymentStatus === "awaiting_transfer" ? "awaiting_payment" : null;
  }
  const current = order.sellerDeliveries?.[sellerId]?.status ?? "awaiting_packing";
  return current === "awaiting_packing" || current === "packed" ? current : null;
}

/** How many seller parts of orders are still to be submitted or paid, across every state. */
export function countOutstandingOrders(orders: Order[]): number {
  return orders.reduce(
    (sum, order) => sum + (order.sellerIds ?? []).filter((id) => outstandingStatusFor(order, id) !== null).length,
    0,
  );
}

/** Groups outstanding orders by the seller's state. Orders already handed in or cancelled are left out. */
export function buildOutstandingByState(orders: Order[], sellers: Seller[]): Map<string, OutstandingOrder[]> {
  const sellerById = new Map(sellers.map((s) => [s.id, s]));
  const byState = new Map<string, OutstandingOrder[]>();

  for (const order of orders) {
    for (const sellerId of order.sellerIds ?? []) {
      const seller = sellerById.get(sellerId);
      if (!seller?.state) continue;

      const status = outstandingStatusFor(order, sellerId);
      if (!status) continue;

      const entry: OutstandingOrder = {
        orderId: order.id,
        orderCode: order.orderCode,
        sellerId,
        sellerName: seller.businessName,
        sellerWhatsApp: seller.whatsappNumber,
        status,
        items: order.items
          .filter((i) => i.sellerId === sellerId)
          .map((i) => `${i.name} (${i.size}, ${i.color}) × ${i.quantity}`),
      };
      byState.set(seller.state, [...(byState.get(seller.state) ?? []), entry]);
    }
  }

  return byState;
}

/** One seller's goods at a collection centre that OgoBest has not yet confirmed. */
export interface AwaitingGoods {
  orderId: string;
  orderCode: string;
  sellerId: string;
  sellerName: string;
  items: string[];
  /** The seller’s packing note. Seen by the collection centre and admin only. */
  sellerNote?: string;
}

/** The latest note the seller left on their delivery steps, if any. */
export function sellerNoteFor(order: Order, sellerId: string): string | undefined {
  const history = order.sellerDeliveries?.[sellerId]?.history ?? [];
  return [...history].reverse().find((e) => e.note)?.note;
}

/** Groups goods that sellers have brought to a centre, keyed by the seller's state. */
export function buildAwaitingByState(orders: Order[], sellers: Seller[]): Map<string, AwaitingGoods[]> {
  const sellerById = new Map(sellers.map((s) => [s.id, s]));
  const byState = new Map<string, AwaitingGoods[]>();

  for (const order of orders) {
    for (const [sellerId, delivery] of Object.entries(order.sellerDeliveries ?? {})) {
      if (delivery.status !== "at_collection_centre") continue;
      const seller = sellerById.get(sellerId);
      if (!seller?.state) continue;

      const entry: AwaitingGoods = {
        orderId: order.id,
        orderCode: order.orderCode,
        sellerId,
        sellerName: seller.businessName,
        items: order.items
          .filter((i) => i.sellerId === sellerId)
          .map((i) => `${i.name} (${i.size}, ${i.color}) × ${i.quantity}`),
        sellerNote: sellerNoteFor(order, sellerId),
      };
      byState.set(seller.state, [...(byState.get(seller.state) ?? []), entry]);
    }
  }

  return byState;
}
