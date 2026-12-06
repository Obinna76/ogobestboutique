"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { ArrowLeft, PackageSearch } from "lucide-react";
import { useOrderStore } from "@/lib/store/order-store";
import { findOrderByIdLocalOrMock } from "@/lib/tracking/tracking-service";
import { OrderTrackingView } from "@/components/tracking/OrderTrackingView";

const emptySubscribe = () => () => {};
function useIsClient(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
}

interface OrderDetailClientProps {
  orderId: string;
}

export function OrderDetailClient({ orderId }: OrderDetailClientProps) {
  const isClient = useIsClient();
  const localOrders = useOrderStore((state) => state.orders);

  const order = isClient
    ? findOrderByIdLocalOrMock(localOrders, orderId)
    : findOrderByIdLocalOrMock([], orderId);

  return (
    <main className="bg-surface">
      <section className="border-b border-[#ECE8E1] bg-[#F7F5F2] py-8 sm:py-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
          <Link
            href="/track"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6E6A63] transition hover:text-[#111111]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Order Lookup
          </Link>

          <h1 className="mt-3 font-sans text-2xl font-extrabold tracking-tight text-[#111111] uppercase sm:text-3xl">
            {order ? `Order ${order.orderCode}` : "Order Status"}
          </h1>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-10">
        {order ? (
          <OrderTrackingView order={order} />
        ) : (
          <div className="mx-auto max-w-lg rounded-2xl border border-[#ECE8E1] bg-[#F7F5F2] px-6 py-14 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-white text-[#111111]">
              <PackageSearch className="h-5 w-5" />
            </div>
            <h2 className="mt-4 font-sans text-lg font-bold text-[#111111]">
              Order Not Found Locally
            </h2>
            <p className="mt-1.5 text-xs text-[#5D5952] sm:text-sm">
              Try looking up your Order Code and phone number on the Track Order
              page.
            </p>
            <Link
              href="/track"
              className="mt-6 inline-flex items-center rounded-full bg-[#111111] px-6 py-2.5 text-xs font-semibold text-white"
            >
              Go to Track Order
            </Link>
          </div>
        )}
      </section>
    </main>
  );
}
