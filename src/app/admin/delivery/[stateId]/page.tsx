import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminAuthGate } from "@/components/admin/AdminAuthGate";
import { AdminDeliveryStatePage } from "@/components/admin/AdminDeliveryStatePage";
import { isNigerianStateId } from "@/lib/constants/nigeria-states";

export const metadata: Metadata = {
  title: "Ready for Delivery",
  description: "Packages ready for delivery to a state, grouped by delivery day.",
};

export default async function AdminDeliveryPage({ params }: { params: Promise<{ stateId: string }> }) {
  const { stateId } = await params;
  if (!isNigerianStateId(stateId)) notFound();

  return (
    <AdminAuthGate>
      <AdminDeliveryStatePage stateId={stateId} />
    </AdminAuthGate>
  );
}
