import type { Metadata } from "next";
import { Suspense } from "react";
import { STORE_INFO } from "@/lib/constants/store";
import { AdminAuthGate } from "@/components/admin/AdminAuthGate";
import { AdminDashboardClient } from "@/components/admin/AdminDashboardClient";

export const metadata: Metadata = {
  title: "Admin Dashboard",
  description: `Manage products, Size x Color inventory, orders, and live delivery tracking for ${STORE_INFO.name}.`,
};

export default function AdminPage() {
  return (
    <AdminAuthGate>
      <Suspense fallback={null}>
        <AdminDashboardClient />
      </Suspense>
    </AdminAuthGate>
  );
}
