import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminAuthGate } from "@/components/admin/AdminAuthGate";
import { AdminCollectionStatePage } from "@/components/admin/AdminCollectionStatePage";
import { isNigerianStateId } from "@/lib/constants/nigeria-states";

export const metadata: Metadata = {
  title: "Collection Centre",
  description: "Collection centre fee and goods awaiting collection.",
};

export default async function AdminCollectionPage({ params }: { params: Promise<{ stateId: string }> }) {
  const { stateId } = await params;
  if (!isNigerianStateId(stateId)) notFound();

  return (
    <AdminAuthGate>
      <AdminCollectionStatePage stateId={stateId} />
    </AdminAuthGate>
  );
}
