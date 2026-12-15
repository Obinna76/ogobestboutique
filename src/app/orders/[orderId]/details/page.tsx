import type { Metadata } from "next";
import { OrderDetailClient } from "@/components/tracking/OrderDetailClient";

export const metadata: Metadata = {
  title: "Order details",
  description: "Where your order is, its checkpoint history and the sellers in it.",
};

export default async function OrderDetailsPage({ params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;
  return <OrderDetailClient orderId={orderId} view="details" />;
}
