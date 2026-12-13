"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect } from "react";
import { ArrowLeft } from "lucide-react";
import { AdminOrderTracking } from "@/components/admin/AdminOrderTracking";
import { useAdminStore } from "@/lib/store/admin-store";

/** Admin page for one order: live tracking and payment, opened from the orders list. */
export function AdminOrderPage() {
  const params = useParams<{ orderId: string }>();
  const orderId = String(params.orderId ?? "");

  const orders = useAdminStore((state) => state.orders);
  const updatePaymentStatus = useAdminStore((state) => state.updatePaymentStatus);
  const pushTrackingCheckpoint = useAdminStore((state) => state.pushTrackingCheckpoint);
  const handToTransport = useAdminStore((state) => state.handToTransport);

  useEffect(() => useAdminStore.getState().startSync(), []);

  const order = orders.find((o) => o.id === orderId || o.id === orderId.toLowerCase());

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
      <Link
        href="/admin"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#111111] hover:underline"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to dashboard
      </Link>

      {!order && orders.length === 0 && (
        <p className="rounded-2xl border border-[#ECE8E1] bg-surface p-6 text-sm text-[#6E6A63]">
          Loading order…
        </p>
      )}

      {!order && orders.length > 0 && (
        <p className="rounded-2xl border border-[#ECE8E1] bg-surface p-6 text-sm text-[#6E6A63]">
          This order could not be found. It may have been deleted.
        </p>
      )}

      {order && (
        <AdminOrderTracking
          key={`${order.id}:${order.trackingStatus}:${order.paymentStatus}`}
          order={order}
          onUpdatePaymentStatus={updatePaymentStatus}
          onPushTrackingUpdate={pushTrackingCheckpoint}
          onHandToTransport={handToTransport}
        />
      )}
    </main>
  );
}
