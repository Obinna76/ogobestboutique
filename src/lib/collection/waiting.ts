import type { Order } from "@/types/store";
import { isWaitingForBucket } from "@/lib/collection/schedule";

/** Seller parts of orders that are collected, waiting for their delivery day, grouped by the buyer's state. */
export function countWaitingByState(orders: Order[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const order of orders) {
    if (!order.deliveryState) continue;
    const waiting = (order.sellerIds ?? []).filter((id) => isWaitingForBucket(order, id)).length;
    if (waiting > 0) counts.set(order.deliveryState, (counts.get(order.deliveryState) ?? 0) + waiting);
  }
  return counts;
}

export interface DeliveryCounts {
  /** Orders with at least one package in a bucket that has gone to transport, not yet out for delivery. */
  inTransit: number;
  /** Orders with at least one package out for delivery. */
  outForDelivery: number;
}

/** Per state, the number of individual orders with packages in transit or out for delivery. */
export function countDeliveryByState(orders: Order[]): Map<string, DeliveryCounts> {
  const counts = new Map<string, DeliveryCounts>();
  for (const order of orders) {
    if (!order.deliveryState) continue;
    let inTransit = false;
    let out = false;
    for (const sellerId of order.sellerIds ?? []) {
      if (order.outForDelivery?.[sellerId]) out = true;
      else if (order.dispatchedBuckets?.[sellerId]) inTransit = true;
    }
    if (!inTransit && !out) continue;
    const current = counts.get(order.deliveryState) ?? { inTransit: 0, outForDelivery: 0 };
    if (inTransit) current.inTransit++;
    if (out) current.outForDelivery++;
    counts.set(order.deliveryState, current);
  }
  return counts;
}
