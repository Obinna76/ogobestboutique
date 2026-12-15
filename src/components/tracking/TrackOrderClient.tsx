"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { PackageSearch, Search } from "lucide-react";
import { fetchMyOrders, lookupOrder, saveTrackingSession } from "@/lib/tracking/order-lookup";
import { useAccountStore } from "@/lib/store/account-store";
import { TRACKING_STAGE_LABELS } from "@/lib/constants/store";
import type { Order } from "@/types/store";
import { OrderTrackingView } from "@/components/tracking/OrderTrackingView";
import { TrackingCard, type DotTone } from "@/components/ui/TrackingCard";

/**
 * The list dot for one order: yellow while payment is not confirmed, green while still moving,
 * grey once complete, red if cancelled.
 */
function orderTone(order: Order): DotTone {
  if (order.trackingStatus === "cancelled") return "failed";
  if (order.trackingStatus === "delivered" || order.trackingStatus === "picked_up" || order.completedAt) return "idle";
  if (order.paymentStatus === "awaiting_transfer" || order.paymentStatus === "pending") return "waiting";
  // Steady green until the parcel is actually moving; only then does the dot pulse.
  if (order.trackingStatus === "in_transit" || order.trackingStatus === "out_for_delivery") return "active";
  return "ready";
}

export function TrackOrderClient() {
  const [orderCode, setOrderCode] = useState("");
  const [phone, setPhone] = useState("");
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [notFoundError, setNotFoundError] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const signedIn = useAccountStore((s) => s.status === "signed_in");
  const [myOrders, setMyOrders] = useState<Order[] | null>(null);
  const [myOrdersError, setMyOrdersError] = useState<string | null>(null);

  useEffect(() => {
    if (!signedIn) return;
    let cancelled = false;
    fetchMyOrders()
      .then((orders) => {
        if (!cancelled) setMyOrders(orders);
      })
      .catch((error: unknown) => {
        if (!cancelled) setMyOrdersError(error instanceof Error ? error.message : "Could not load your orders.");
      });
    return () => {
      cancelled = true;
    };
  }, [signedIn]);

  async function handleLookup(event: React.FormEvent) {
    event.preventDefault();
    setIsLoading(true);
    setLookupError(null);
    try {
      const order = await lookupOrder(orderCode.trim(), phone.trim());
      saveTrackingSession({ orderCode: order.orderCode, phone: phone.trim() });
      setSelectedOrder(order);
      setNotFoundError(false);
    } catch (error) {
      setSelectedOrder(null);
      const message = error instanceof Error ? error.message : "";
      if (message === "Order not found.") {
        setNotFoundError(true);
      } else {
        setNotFoundError(false);
        setLookupError(message || "Could not look up your order. Try again.");
      }
    } finally {
      setIsLoading(false);
    }
  }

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

          <div className="mt-4">
            <p className="text-[11px] font-semibold tracking-[0.22em] text-[#6E6A63] uppercase">
              LIVE DELIVERY &amp; PICKUP TRACKER
            </p>
            <h1 className="mt-2 font-sans text-3xl font-extrabold tracking-tight text-[#111111] uppercase sm:text-4xl">
              Track Your Order
            </h1>
            <p className="mt-2 max-w-xl text-xs leading-relaxed text-[#5D5952] sm:text-sm">
              Enter your Order Code and checkout phone number to see where your
              package currently is, rider details, or in-store pickup
              readiness.
            </p>
          </div>

          {/* Rounded Lookup Bar */}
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
              disabled={isLoading}
              className="h-11 rounded-xl bg-[#111111] px-6 text-xs font-semibold tracking-wider text-white uppercase transition hover:bg-[#2A2A2A] disabled:opacity-60 sm:col-span-3"
            >
              {isLoading ? "Searching…" : "Track Order"}
            </button>
          </form>
          {lookupError && (
            <p role="alert" className="mt-3 text-xs text-red-700">
              {lookupError}
            </p>
          )}
        </div>
      </section>

      {/* Tracking Result Area */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-10">
        {signedIn && !selectedOrder && (
          <div className="mb-10">
            <h2 className="font-sans text-base font-bold text-[#111111]">Your orders</h2>
            {myOrdersError && (
              <p role="alert" className="mt-3 text-xs text-red-700">
                {myOrdersError}
              </p>
            )}
            {!myOrdersError && myOrders === null && (
              <p className="mt-3 text-sm text-[#6E6A63]">Loading your orders…</p>
            )}
            {myOrders?.length === 0 && (
              <p className="mt-3 rounded-2xl border border-dashed border-[#DED9D0] p-6 text-center text-sm text-[#6E6A63]">
                You have no orders yet.
              </p>
            )}
            {myOrders && myOrders.length > 0 && (
              <div className="mt-4 space-y-3">
                {myOrders.map((order) => {
                  const tone = orderTone(order);
                  return (
                    <TrackingCard
                      key={order.id}
                      compact
                      code={order.orderCode}
                      subtitle={new Date(order.createdAt).toLocaleString("en-NG", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                      location={order.currentLocation}
                      status={tone === "waiting" ? "Payment awaiting confirmation" : TRACKING_STAGE_LABELS[order.trackingStatus]}
                      active={tone === "active"}
                      tone={tone}
                      href={`/orders/${order.id}`}
                    />
                  );
                })}
              </div>
            )}
          </div>
        )}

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
              with that phone number. Double-check both fields.
            </p>
          </div>
        ) : selectedOrder ? (
          <OrderTrackingView order={selectedOrder} />
        ) : null}
      </section>
    </main>
  );
}
