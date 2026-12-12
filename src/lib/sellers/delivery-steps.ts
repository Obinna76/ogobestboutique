import type { SellerDeliveryStatus } from "@/types/store";

/**
 * Steps a seller moves through, in order. The seller can't mark "collected"; OgoBest does that
 * after checking the goods in at the collection centre. Safe to use in the browser.
 */
export const SELLER_DELIVERY_STEPS: SellerDeliveryStatus[] = [
  "awaiting_packing",
  "packed",
  "at_collection_centre",
];

export const SELLER_DELIVERY_LABELS: Record<SellerDeliveryStatus, string> = {
  awaiting_packing: "Awaiting packing",
  packed: "Packed",
  at_collection_centre: "Delivered to collection centre",
  collected: "Collected by OgoBest",
  dispatched: "Dispatched",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  cancelled: "Cancelled (late)",
};
