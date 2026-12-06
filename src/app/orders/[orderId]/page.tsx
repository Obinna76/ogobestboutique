import type { Metadata } from "next";
import { STORE_INFO } from "@/lib/constants/store";
import { OrderDetailClient } from "@/components/tracking/OrderDetailClient";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ orderId: string }>;
}): Promise<Metadata> {
  const { orderId } = await params;
  return {
    title: `Order ${orderId.toUpperCase()}`,
    description: `Live order and delivery tracking for ${STORE_INFO.name}.`,
  };
}

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const { orderId } = await params;
  return <OrderDetailClient orderId={orderId} />;
}
