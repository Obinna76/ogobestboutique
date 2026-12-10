import "server-only";
import { SELLER_DELIVERY_STEPS } from "@/lib/sellers/delivery-steps";
import { deliveryDeadlineFor } from "@/lib/sellers/delivery-deadline";
import { getAdminDb } from "@/lib/firebase/admin";
import type {
  Order,
  OrderCustomer,
  OrderItem,
  SellerDelivery,
  SellerDeliveryStatus,
  FulfillmentType,
  DeliveryZone,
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
 * What a seller may see of an order: only their own items, the customer's
 * delivery details, and their own share. No payment details, no other sellers.
 */
export interface SellerOrderView {
  id: string;
  orderCode: string;
  createdAt: string;
  customer: Pick<OrderCustomer, "fullName" | "phone">;
  fulfillmentType: FulfillmentType;
  deliveryZone?: DeliveryZone;
  deliveryAddress?: string;
  items: OrderItem[];
  itemsSubtotalKobo: number;
  delivery: SellerDelivery;
  /** When this seller must deliver by. Set once the order is paid. */
  deliveryDeadline?: string;
}

function requireDb() {
  const db = getAdminDb();
  if (!db) throw new SellerOrderError("Firebase is not configured.", 503);
  return db;
}

function toView(order: Order, sellerId: string): SellerOrderView {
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
    customer: { fullName: order.customer.fullName, phone: order.customer.phone },
    fulfillmentType: order.fulfillmentType,
    deliveryZone: order.deliveryZone,
    deliveryAddress: order.deliveryAddress,
    items,
    itemsSubtotalKobo: items.reduce((sum, item) => sum + item.unitPriceKobo * item.quantity, 0),
    delivery,
    deliveryDeadline: order.paidAt ? deliveryDeadlineFor(order.paidAt) : undefined,
  };
}

/** Orders that contain this seller's items, newest first. */
export async function listSellerOrders(sellerId: string): Promise<SellerOrderView[]> {
  const snapshot = await requireDb().collection("orders").where("sellerIds", "array-contains", sellerId).get();
  return snapshot.docs
    .map((doc) => toView({ ...(doc.data() as Omit<Order, "id">), id: doc.id } as Order, sellerId))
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

  const ref = requireDb().collection("orders").doc(orderId);
  return requireDb().runTransaction(async (tx) => {
    const snapshot = await tx.get(ref);
    if (!snapshot.exists) throw new SellerOrderError("Order not found.", 404);
    const order = { ...(snapshot.data() as Omit<Order, "id">), id: snapshot.id } as Order;
    if (!order.sellerIds?.includes(sellerId)) throw new SellerOrderError("Order not found.", 404);

    const current = order.sellerDeliveries?.[sellerId]?.status ?? "awaiting_packing";
    if (current === "cancelled") throw new SellerOrderError("These items were cancelled for missing the deadline.", 409);
    if (SELLER_DELIVERY_STEPS.indexOf(current) >= nextIndex) {
      throw new SellerOrderError("This step has already been passed.", 409);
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
    const allDelivered = order.sellerIds.every((id) => {
      const status = deliveries[id]?.status;
      return status === "delivered" || status === "cancelled";
    });
    tx.update(ref, {
      [`sellerDeliveries.${sellerId}`]: delivery,
      // Starts the 3-day window for the customer to confirm, after which the order closes automatically.
      ...(allDelivered && !order.deliveredAt ? { deliveredAt: now } : {}),
    });
    return toView({ ...order, sellerDeliveries: deliveries }, sellerId);
  });
}
