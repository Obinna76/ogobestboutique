import type { Order } from "@/types/store";

/**
 * Online orders are ready for the seller only after OgoBest confirms payment.
 * Pay on Delivery and Pay on Pickup orders are ready at once.
 */
export function isReadyToPack(order: Pick<Order, "paymentMethod" | "paymentStatus">): boolean {
  if (order.paymentMethod === "pay_on_delivery" || order.paymentMethod === "pay_on_pickup") return true;
  return order.paymentStatus === "paid";
}
