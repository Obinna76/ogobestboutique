"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { PackageSearch, Search, Sparkles } from "lucide-react";
import { MOCK_ORDERS } from "@/data/mock-orders";
import { useOrderStore } from "@/lib/store/order-store";
import { findOrderInLocalOrMock } from "@/lib/tracking/tracking-service";
import type { Order } from "@/types/store";
import { OrderTrackingView } from "@/components/tracking/OrderTrackingView";

const emptySubscribe = () => () => {};
function useIsClient(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
}

export function TrackOrderClient() {
  const isClient = useIsClient();
  const localOrders = useOrderStore((state) => state.orders);

  const [orderCode, setOrderCode] = useState(MOCK_ORDERS[0].orderCode);
  const [phone, setPhone] = useState(MOCK_ORDERS[0].customer.phone);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(
    MOCK_ORDERS[0],
  );
  const [notFoundError, setNotFoundError] = useState(false);

  function handleLookup(event: React.FormEvent) {
    event.preventDefault();
    const match = findOrderInLocalOrMock(localOrders, orderCode, phone);
    if (match) {
      setSelectedOrder(match);
      setNotFoundError(false);
    } else {
      setSelectedOrder(null);
      setNotFoundError(true);
    }
  }

  function handleQuickSelect(order: Order) {
    setOrderCode(order.orderCode);
    setPhone(order.customer.phone);
    setSelectedOrder(order);
    setNotFoundError(false);
  }

  const quickExamples = [
    ...(isClient ? localOrders.slice(0, 2) : []),
    ...MOCK_ORDERS,
  ];

  return (
    <main className="bg-surface">
      {/* Editorial Warm-Stone Header Band */}
      <section className="border-b border-[#ECE8E1] bg-[#F7F5F2] py-10 sm:py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-2 text-xs text-[#6E6A63]"
          >
            <Link href="/" className="hover:text-[#111111]">
              Home
            </Link>
            <span>/</span>
            <span className="font-medium text-[#111111]">Track Order</span>
          </nav>

          <div className="mt-4 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-[11px] font-semibold tracking-[0.22em] text-[#6E6A63] uppercase">
                LIVE DELIVERY &amp; PICKUP TRACKER
              </p>
              <h1 className="mt-2 font-sans text-3xl font-extrabold tracking-tight text-[#111111] uppercase sm:text-4xl">
                Track Your Order
              </h1>
              <p className="mt-2 max-w-xl text-xs leading-relaxed text-[#5D5952] sm:text-sm">
                Enter your Order Code and checkout phone number to see where
                your package currently is, rider details, or Ogbete Market
                pickup readiness.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 self-start rounded-full border border-[#DED9D0] bg-white px-3.5 py-1.5 text-[11px] font-semibold text-[#6E6A63] sm:self-auto">
              <Sparkles className="h-3.5 w-3.5 text-[#111111]" />
              Preview Mode · Firestore sync wired in Phase 5/6
            </span>
          </div>

          {/* Rounded Lookup Bar matching attached reference */}
          <form
            onSubmit={handleLookup}
            className="mt-7 grid gap-3 rounded-2xl border border-[#ECE8E1] bg-white p-3 shadow-xs sm:grid-cols-12"
          >
            <div className="relative sm:col-span-5">
              <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#6E6A63]" />
              <input
                type="text"
                required
                value={orderCode}
                onChange={(e) => setOrderCode(e.target.value)}
                placeholder="Order Code (e.g. OGB-2026-1042)"
                aria-label="Order Code"
                className="h-11 w-full rounded-xl bg-[#F7F5F2] pr-3 pl-10 font-mono text-xs font-semibold text-[#111111] uppercase placeholder:font-sans placeholder:font-normal placeholder:normal-case placeholder:text-[#9E9990] focus:outline-none sm:text-sm"
              />
            </div>

            <div className="sm:col-span-4">
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Phone Number (e.g. 08031234567)"
                aria-label="Checkout Phone Number"
                className="h-11 w-full rounded-xl bg-[#F7F5F2] px-4 text-xs text-[#111111] placeholder:text-[#9E9990] focus:outline-none sm:text-sm"
              />
            </div>

            <button
              type="submit"
              className="h-11 rounded-xl bg-[#111111] px-6 text-xs font-semibold tracking-wider text-white uppercase transition hover:bg-[#2A2A2A] sm:col-span-3"
            >
              Track Order
            </button>
          </form>

          {/* Quick-Test Sample & Recent Order Pills */}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold text-[#6E6A63]">
              Quick preview:
            </span>
            {quickExamples.map((sample) => {
              const isSelected = selectedOrder?.orderCode === sample.orderCode;
              return (
                <button
                  key={sample.orderCode}
                  type="button"
                  onClick={() => handleQuickSelect(sample)}
                  className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                    isSelected
                      ? "border-[#111111] bg-[#111111] text-white"
                      : "border-[#DED9D0] bg-white text-[#111111] hover:border-[#111111]"
                  }`}
                >
                  {sample.orderCode} ·{" "}
                  {sample.fulfillmentType === "pickup"
                    ? "Pickup"
                    : sample.deliveryZone === "interstate"
                      ? "Interstate"
                      : "Enugu Rider"}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Tracking Result Area */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-10">
        {notFoundError ? (
          <div className="mx-auto max-w-lg rounded-2xl border border-[#ECE8E1] bg-[#F7F5F2] px-6 py-14 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-white text-[#111111]">
              <PackageSearch className="h-5 w-5" />
            </div>
            <h2 className="mt-4 font-sans text-lg font-bold text-[#111111]">
              Order Not Found
            </h2>
            <p className="mt-1.5 text-xs text-[#5D5952] sm:text-sm">
              We couldn&apos;t match{" "}
              <span className="font-mono font-semibold text-[#111111]">
                {orderCode}
              </span>{" "}
              with that phone number. Double-check both fields or tap one of the
              preview pills above.
            </p>
          </div>
        ) : selectedOrder ? (
          <OrderTrackingView order={selectedOrder} />
        ) : null}
      </section>
    </main>
  );
}
