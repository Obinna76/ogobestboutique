import { redirect } from "next/navigation";

/** Seller order pages moved to /partner/seller/orders/[orderId]. */
export default async function LegacySellerOrderPage({ params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;
  redirect(`/partner/seller/orders/${encodeURIComponent(orderId)}`);
}
