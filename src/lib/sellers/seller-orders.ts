import "server-only";
import { SELLER_DELIVERY_STEPS } from "@/lib/sellers/delivery-steps";
import { deadlineHoursFor, deliveryDeadlineFor } from "@/lib/sellers/delivery-deadline";
import { isResolved } from "@/lib/sellers/order-completion";
import { isReadyToPack } from "@/lib/sellers/order-readiness";
import { getAdminDb } from "@/lib/firebase/admin";
import { applyStage } from "@/lib/tracking/apply-stage";
import type {
  Order,
  OrderItem,
  SellerDelivery,
  SellerDeliveryStatus,
} from "@/types/store";

export class SellerOrderError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export { SELLER_DELIVERY_STEPS, SELLER_DELIVERY_LABELS } from "@/lib/sellers/delivery-steps";

/**
 * What a seller may see of an order: only their own items and their own share.
 * Never the buyer's name, phone or address, and never other sellers or payment details.
 */
export interface SellerOrderView {
  id: string;
  orderCode: string;
  createdAt: string;
  items: OrderItem[];
  itemsSubtotalKobo: number;
  delivery: SellerDelivery;
  /** When this seller must deliver by. Set once the order is paid. */
  deliveryDeadline?: string;
  /** False until OgoBest confirms payment. The seller may only start packing when this is true. */
  readyToPack: boolean;
  /** Same-state orders skip the collection centre: a rider collects from the shop once packed. */
  sameState: boolean;
}


function requireDb() {
  const db = getAdminDb();
  if (!db) throw new SellerOrderError("Firebase is not configured.", 503);
  return db;
}

function toView(order: Order, sellerId: string, sellerState: string | undefined): SellerOrderView {
  const items = order.items.filter((item) => item.sellerId === sellerId);
  const delivery: SellerDelivery = order.sellerDeliveries?.[sellerId] ?? {
    status: "awaiting_packing",
    history: [],
    updatedAt: order.createdAt,
  };
  return {
    id: order.id,
    orderCode: order.orderCode,
    createdAt: order.createdAt,
    items,
    itemsSubtotalKobo: items.reduce((sum, item) => sum + item.unitPriceKobo * item.quantity, 0),
    delivery,
    deliveryDeadline: order.paidAt
      ? deliveryDeadlineFor(order.paidAt, deadlineHoursFor(sellerState, order.deliveryState))
      : undefined,
    readyToPack: isReadyToPack(order),
    sameState: order.sameStateDelivery === true,
  };
}

async function sellerStateOf(sellerId: string): Promise<string | undefined> {
  const snap = await requireDb().collection("sellers").doc(sellerId).get();
  return (snap.data()?.state as string | undefined) ?? undefined;
}

/** Orders that contain this seller's items, newest first. */
export async function listSellerOrders(sellerId: string): Promise<SellerOrderView[]> {
  const [snapshot, sellerState] = await Promise.all([
    requireDb().collection("orders").where("sellerIds", "array-contains", sellerId).get(),
    sellerStateOf(sellerId),
  ]);
  return snapshot.docs
    .map((doc) => toView({ ...(doc.data() as Omit<Order, "id">), id: doc.id } as Order, sellerId, sellerState))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** Moves this seller's delivery forward one or more steps. Never backwards, never touches other sellers. */
export async function advanceSellerDelivery(
  sellerId: string,
  orderId: string,
  nextStatus: SellerDeliveryStatus,
  note: string | undefined,
): Promise<SellerOrderView> {
  const nextIndex = SELLER_DELIVERY_STEPS.indexOf(nextStatus);
  if (nextIndex === -1) throw new SellerOrderError("Unknown delivery step.", 400);

  const sellerState = await sellerStateOf(sellerId);
  const ref = requireDb().collection("orders").doc(orderId);
  return requireDb().runTransaction(async (tx) => {
    const snapshot = await tx.get(ref);
    if (!snapshot.exists) throw new SellerOrderError("Order not found.", 404);
    const order = { ...(snapshot.data() as Omit<Order, "id">), id: snapshot.id } as Order;
    if (!order.sellerIds?.includes(sellerId)) throw new SellerOrderError("Order not found.", 404);

    if (!isReadyToPack(order)) {
      throw new SellerOrderError("Payment for this order has not been confirmed yet.", 409);
    }
    const current = order.sellerDeliveries?.[sellerId]?.status ?? "awaiting_packing";
    if (current === "cancelled") throw new SellerOrderError("These items were cancelled for missing the deadline.", 409);
    // Once OgoBest has collected the goods, or the order is on an older flow, the seller can't move it.
    if (current !== "awaiting_packing" && SELLER_DELIVERY_STEPS.indexOf(current) === -1) {
      throw new SellerOrderError("OgoBest has already taken over this order.", 409);
    }
    if (SELLER_DELIVERY_STEPS.indexOf(current) >= nextIndex) {
      throw new SellerOrderError("This step has already been passed.", 409);
    }
    const sameState = order.sameStateDelivery === true;
    if (sameState && nextStatus === "at_collection_centre") {
      throw new SellerOrderError("This order is for the same state. A rider collects it from your shop, so there is no collection centre step.", 409);
    }

    const now = new Date().toISOString();
    const trimmedNote = note?.trim() ? note.trim().slice(0, 300) : undefined;
    const previous = order.sellerDeliveries?.[sellerId];
    const delivery: SellerDelivery = {
      status: nextStatus,
      history: [
        ...(previous?.history ?? []),
        { status: nextStatus, note: trimmedNote, timestamp: now },
      ],
      updatedAt: now,
    };
    const deliveries = { ...order.sellerDeliveries, [sellerId]: delivery };
    const allResolved = order.sellerIds.every((id) => isResolved(deliveries[id]?.status));

    // Same-state: once packed, the buyer sees Packed and riders in the state are offered the package.
    const packedTracking = sameState && nextStatus === "packed"
      ? applyStage(order, "packed", "Packed at the seller’s shop", now)
      : null;

    tx.update(ref, {
      [`sellerDeliveries.${sellerId}`]: delivery,
      // Starts the 3-day window for the customer to confirm, after which the order closes automatically.
      ...(allResolved && !order.deliveredAt ? { deliveredAt: now } : {}),
      ...(packedTracking
        ? {
            trackingStatus: packedTracking.trackingStatus,
            currentLocation: packedTracking.currentLocation,
            trackingHistory: packedTracking.trackingHistory,
            updatedAt: now,
          }
        : {}),
    });
    return toView({ ...order, sellerDeliveries: deliveries }, sellerId, sellerState);
  });
}
