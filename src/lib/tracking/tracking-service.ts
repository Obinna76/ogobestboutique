import { MOCK_ORDERS } from "@/data/mock-orders";
import type { FulfillmentType, Order, TrackingStatus } from "@/types/store";

export interface TrackingStepMeta {
  key: TrackingStatus;
  label: string;
}

export const DELIVERY_STEPS: TrackingStepMeta[] = [
  { key: "order_placed", label: "Placed" },
  { key: "packed", label: "Packed" },
  { key: "in_transit", label: "In Transit" },
  { key: "out_for_delivery", label: "Out for Delivery" },
  { key: "delivered", label: "Delivered" },
];

export const PICKUP_STEPS: TrackingStepMeta[] = [
  { key: "order_placed", label: "Placed" },
  { key: "payment_confirmed", label: "Confirmed" },
  { key: "ready_for_pickup", label: "Ready for Pickup" },
  { key: "picked_up", label: "Picked Up" },
];

export function getTrackingStepsForOrder(
  fulfillmentType: FulfillmentType,
): TrackingStepMeta[] {
  return fulfillmentType === "pickup" ? PICKUP_STEPS : DELIVERY_STEPS;
}

/**
 * Compute 0-based active index along the visual route progress bar.
 */
export function getActiveStepIndex(
  fulfillmentType: FulfillmentType,
  status: TrackingStatus,
): number {
  if (fulfillmentType === "pickup") {
    switch (status) {
      case "picked_up":
        return 3;
      case "ready_for_pickup":
        return 2;
      case "payment_confirmed":
      case "packed":
        return 1;
      default:
        return 0;
    }
  }

  switch (status) {
    case "delivered":
      return 4;
    case "out_for_delivery":
      return 3;
    case "dispatched":
    case "in_transit":
      return 2;
    case "packed":
    case "payment_confirmed":
      return 1;
    default:
      return 0;
  }
}

export function normalizePhoneLast10(phone: string): string {
  return phone.replace(/[^\d]/g, "").slice(-10);
}

/**
 * Lookup order from local Zustand orders + demo mock orders.
 * TODO (Phase 5/6): Replace with server API / Firestore `onSnapshot` query
 * verifying `orderCode` + `customer.phone`.
 */
export function findOrderInLocalOrMock(
  localOrders: Order[],
  orderCode: string,
  phone: string,
): Order | undefined {
  const cleanCode = orderCode.trim().toUpperCase();
  const cleanPhone = normalizePhoneLast10(phone);
  if (!cleanCode || cleanPhone.length < 7) return undefined;

  const combined = [...localOrders, ...MOCK_ORDERS];
  return combined.find(
    (order) =>
      order.orderCode.toUpperCase() === cleanCode &&
      normalizePhoneLast10(order.customer.phone) === cleanPhone,
  );
}

/**
 * Find order by ID or orderCode for `/orders/[orderId]` route preview.
 * TODO (Phase 5/6): Fetch securely from Firestore using order token/auth.
 */
export function findOrderByIdLocalOrMock(
  localOrders: Order[],
  orderId: string,
): Order | undefined {
  const target = orderId.trim().toLowerCase();
  const combined = [...localOrders, ...MOCK_ORDERS];
  return combined.find(
    (order) =>
      order.id.toLowerCase() === target ||
      order.orderCode.toLowerCase() === target,
  );
}

export function formatTrackingDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-NG", {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}
