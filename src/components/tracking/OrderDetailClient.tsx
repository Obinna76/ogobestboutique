"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, PackageSearch } from "lucide-react";
import { fetchMyOrder, getTrackingSession, lookupOrder } from "@/lib/tracking/order-lookup";
import { useAccountStore } from "@/lib/store/account-store";
import type { Order } from "@/types/store";
import { OrderTrackingView } from "@/components/tracking/OrderTrackingView";

interface OrderDetailClientProps {
  orderId: string;
  /** "summary" is the order page; "details" is the More details page. */
  view?: "summary" | "details";
}

type LoadState =
  | { status: "loading" }
  | { status: "ready"; order: Order }
  | { status: "needs-lookup" }
  | { status: "error"; message: string };

/**
 * Signed-in customers load their own orders directly. Guests need the order code and
 * phone number from the track page, which is stored for this session.
 */
export function OrderDetailClient({ orderId, view = "summary" }: OrderDetailClientProps) {
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const authStatus = useAccountStore((s) => s.status);

  useEffect(() => {
    // Wait until we know whether someone is signed in.
    if (authStatus === "loading") return;

    let cancelled = false;
    const session = getTrackingSession();
    const guestLookup = () =>
      session ? lookupOrder(orderId, session.phone) : Promise.reject(new Error("No lookup session."));
    const request =
      authStatus === "signed_in"
        ? fetchMyOrder(orderId).catch(() => guestLookup())
        : guestLookup();

    request
      .then((order) => {
        if (!cancelled) setState({ status: "ready", order });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        const message = error instanceof Error ? error.message : "";
        setState(
          !session || message === "Order not found."
            ? { status: "needs-lookup" }
            : { status: "error", message: message || "Could not load this order." },
        );
      });

    return () => {
      cancelled = true;
    };
  }, [orderId, authStatus]);

  const order = state.status === "ready" ? state.order : null;

  return (
    <main className="bg-surface">
      <section className="border-b border-[#ECE8E1] bg-[#F7F5F2] py-8 sm:py-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
          {view === "details" ? (
            <Link
              href={`/orders/${orderId}`}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6E6A63] transition hover:text-[#111111]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to order
            </Link>
          ) : (
            <Link
              href="/track"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6E6A63] transition hover:text-[#111111]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Order Lookup
            </Link>
          )}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-10">
        {state.status === "loading" && (
          <p className="text-center text-sm text-[#6E6A63]">Loading your order…</p>
        )}

        {order && <OrderTrackingView order={order} view={view} />}

        {(state.status === "needs-lookup" || state.status === "error") && (
          <div className="mx-auto max-w-lg rounded-2xl border border-[#ECE8E1] bg-[#F7F5F2] px-6 py-14 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-white text-[#111111]">
              <PackageSearch className="h-5 w-5" />
            </div>
            <h2 className="mt-4 font-sans text-lg font-bold text-[#111111]">
              {state.status === "error" ? "Something went wrong" : "Look up your order first"}
            </h2>
            <p className="mt-1.5 text-xs text-[#5D5952] sm:text-sm">
              {state.status === "error"
                ? state.message
                : "Enter your Order Code and checkout phone number on the Track Order page."}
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
