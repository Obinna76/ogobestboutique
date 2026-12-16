import type { Metadata } from "next";
import { SellerOrderDetail } from "@/components/sellers/SellerOrderDetail";

export const metadata: Metadata = {
  title: "Seller order",
  description: "View and update one of your orders on OgoBest Boutique.",
};

export default async function SellerOrderPage({ params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;
  return <SellerOrderDetail orderId={orderId} />;
}
