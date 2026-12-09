import type { Metadata } from "next";
import { STORE_INFO } from "@/lib/constants/store";
import { AdminAuthGate } from "@/components/admin/AdminAuthGate";
import { AdminOrderPage } from "@/components/admin/AdminOrderPage";

export const metadata: Metadata = {
  title: "Order Tracking",
  description: `Update live delivery tracking for an order at ${STORE_INFO.name}.`,
};

export default function AdminOrderRoute() {
  return (
    <AdminAuthGate>
      <AdminOrderPage />
    </AdminAuthGate>
  );
}
