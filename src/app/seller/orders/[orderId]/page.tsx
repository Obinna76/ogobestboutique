import { redirect } from "next/navigation";

/** Seller order pages moved to /business/seller/orders/[orderId]. */
export default async function LegacySellerOrderPage({ params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;
  redirect(`/business/seller/orders/${encodeURIComponent(orderId)}`);
}
