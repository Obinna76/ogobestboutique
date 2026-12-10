import type { SellerDeliveryStatus } from "@/types/store";

/** Delivery steps a seller moves through, in order. Safe to use in the browser. */
export const SELLER_DELIVERY_STEPS: SellerDeliveryStatus[] = [
  "awaiting_packing",
  "packed",
  "dispatched",
  "out_for_delivery",
  "delivered",
];

export const SELLER_DELIVERY_LABELS: Record<SellerDeliveryStatus, string> = {
  awaiting_packing: "Awaiting packing",
  packed: "Packed",
  dispatched: "Dispatched",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  cancelled: "Cancelled (late)",
};
