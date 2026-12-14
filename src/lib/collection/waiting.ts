import type { Order } from "@/types/store";
import { isWaitingForBucket, outForDeliveryAt } from "@/lib/collection/schedule";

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
  /** Orders with at least one package collected and waiting for its delivery bucket. */
  waiting: number;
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
    let waiting = false;
    let inTransit = false;
    let out = false;
    for (const sellerId of order.sellerIds ?? []) {
      if (outForDeliveryAt(order, sellerId)) out = true;
      else if (order.dispatchedBuckets?.[sellerId]) inTransit = true;
      else if (isWaitingForBucket(order, sellerId)) waiting = true;
    }
    if (!waiting && !inTransit && !out) continue;
    const current = counts.get(order.deliveryState) ?? { waiting: 0, inTransit: 0, outForDelivery: 0 };
    if (waiting) current.waiting++;
    if (inTransit) current.inTransit++;
    if (out) current.outForDelivery++;
    counts.set(order.deliveryState, current);
  }
  return counts;
}
