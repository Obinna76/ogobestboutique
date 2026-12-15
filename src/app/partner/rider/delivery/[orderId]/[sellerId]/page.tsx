import type { Metadata } from "next";
import { RiderDashboard } from "@/components/rider/RiderDashboard";

export const metadata: Metadata = {
  title: "Delivery",
  description: "One delivery you are carrying.",
};

export default async function RiderDeliveryPage({
  params,
}: {
  params: Promise<{ orderId: string; sellerId: string }>;
}) {
  const { orderId, sellerId } = await params;
  return (
    <RiderDashboard
      view={{ kind: "delivery", orderId: decodeURIComponent(orderId), sellerId: decodeURIComponent(sellerId) }}
    />
  );
}
