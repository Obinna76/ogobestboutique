import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminAuthGate } from "@/components/admin/AdminAuthGate";
import { AdminDeliveryDetailPage } from "@/components/admin/AdminDeliveryDetailPage";
import { isNigerianStateId } from "@/lib/constants/nigeria-states";

export const metadata: Metadata = {
  title: "Delivery details",
  description: "Seller and buyer details for one package ready for delivery.",
};

export default async function AdminDeliveryDetailRoute({
  params,
}: {
  params: Promise<{ stateId: string; orderId: string; sellerId: string }>;
}) {
  const { stateId, orderId, sellerId } = await params;
  if (!isNigerianStateId(stateId)) notFound();

  return (
    <AdminAuthGate>
      <AdminDeliveryDetailPage stateId={stateId} orderId={orderId} sellerId={sellerId} />
    </AdminAuthGate>
  );
}
