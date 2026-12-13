import { stateName } from "@/lib/constants/nigeria-states";
import type { Order, TrackingStatus } from "@/types/store";

/** Order of the delivery stages. A stage can only move forward through this list. */
export const STAGE_RANK: Partial<Record<TrackingStatus, number>> = {
  order_placed: 0,
  payment_confirmed: 1,
  packed: 2,
  dispatched: 3,
  in_transit: 4,
  out_for_delivery: 5,
  delivered: 6,
};

export const IN_TRANSIT_SAME_STATE_LOCATION = "In Transit — New Haven / Independence Layout";

export function isSameStateOrder(order: Pick<Order, "sameStateDelivery">): boolean {
  return order.sameStateDelivery === true;
}

/** The stages this order goes through, in order. Same-state and other-state deliveries differ. */
export function stagePath(order: Pick<Order, "sameStateDelivery">): TrackingStatus[] {
  return isSameStateOrder(order)
    ? ["payment_confirmed", "packed", "in_transit", "out_for_delivery", "delivered"]
    : ["payment_confirmed", "packed", "dispatched", "in_transit", "delivered"];
}

/** The next stage the admin is expected to reach, or null when the order is past delivery or not on this path. */
export function nextStageFor(order: Pick<Order, "trackingStatus" | "sameStateDelivery">): TrackingStatus | null {
  const current = STAGE_RANK[order.trackingStatus];
  if (current === undefined) return null;
  return stagePath(order).find((stage) => (STAGE_RANK[stage] ?? -1) > current) ?? null;
}

/** Location text for a stage. Empty when the admin has to type it in. */
export function defaultLocationFor(
  stage: TrackingStatus,
  order: Pick<Order, "sameStateDelivery" | "deliveryState">,
): string {
  switch (stage) {
    case "payment_confirmed":
      return "Payment confirmed at OgoBest Boutique";
    case "packed":
      return "Packed at OgoBest Boutique";
    case "dispatched":
      return "Dispatched from the boutique";
    case "in_transit":
      return isSameStateOrder(order) ? IN_TRANSIT_SAME_STATE_LOCATION : `In transit to ${stateName(order.deliveryState)}`;
    default:
      return "";
  }
}
