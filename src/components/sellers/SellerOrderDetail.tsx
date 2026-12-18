"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { TrackingCard, type DotTone } from "@/components/ui/TrackingCard";
import { fetchSellerOrders, postSellerDelivery } from "@/lib/sellers/client";
import { SELLER_DELIVERY_LABELS, SELLER_DELIVERY_STEPS, sellerOrderStatusLabel } from "@/lib/sellers/delivery-steps";
import { formatNaira } from "@/lib/utils/currency";
import { useAccountStore } from "@/lib/store/account-store";
import type { SellerDeliveryStatus } from "@/types/store";
import type { SellerOrderView, SellerRiderView } from "@/lib/sellers/seller-orders";

/** One order for the signed-in seller, on its own page. */
export function SellerOrderDetail({ orderId }: { orderId: string }) {
  const status = useAccountStore((s) => s.status);
  const openAuth = useAccountStore((s) => s.openAuth);
  const [order, setOrder] = useState<SellerOrderView | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (status !== "signed_in") return;
    let active = true;
    // Reloads every minute so the rider's accept, pickup and delivery show up without a refresh.
    const load = () =>
      fetchSellerOrders()
        .then((list) => {
          if (!active) return;
          const found = list.find((o) => o.id === orderId) ?? null;
          setOrder(found);
          if (!found) setError("This order was not found on your account.");
        })
        .catch((err: unknown) => active && setError(err instanceof Error ? err.message : "Could not load this order."))
        .finally(() => active && setLoaded(true));
    load();
    const timer = window.setInterval(load, 60_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [status, orderId]);

  const back = (
    <Link href="/business/seller" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#111111] hover:underline">
      <ArrowLeft className="h-3.5 w-3.5" /> All orders
    </Link>
  );

  if (status === "signed_out") {
    return (
      <div className="space-y-4">
        {back}
        <p className="text-sm text-[#4D4942]">Log in to view this order.</p>
        <button
          type="button"
          onClick={() => openAuth("login")}
          className="h-11 rounded-full bg-[#111111] px-6 text-xs font-semibold text-white hover:bg-[#2A2A2A]"
        >
          Log in
        </button>
      </div>
    );
  }

  if (!loaded) return <p className="text-sm text-[#6E6A63]">Loading order…</p>;

  if (!order) {
    return (
      <div className="space-y-4">
        {back}
        <p role="alert" className="text-sm text-red-700">
          {error ?? "This order was not found."}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {back}
      {error && (
        <p role="alert" className="text-xs text-red-700">
          {error}
        </p>
      )}
      <SellerOrderCard order={order} onUpdated={setOrder} onError={setError} />
    </div>
  );
}

function SellerOrderCard({
  order,
  onUpdated,
  onError,
}: {
  order: SellerOrderView;
  onUpdated: (order: SellerOrderView) => void;
  onError: (message: string | null) => void;
}) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const current = order.delivery.status;
  const currentIndex = stepIndex(current);
  // Steps the seller controls. Past "at_collection_centre" (or on older statuses) there is no next step for them.
  // Same-state orders stop at "packed": a rider collects from the shop, so there is no collection-centre step.
  const lastStepIndex = order.sameState ? SELLER_DELIVERY_STEPS.indexOf("packed") : SELLER_DELIVERY_STEPS.length - 1;
  const next: SellerDeliveryStatus | undefined =
    currentIndex === -1 || currentIndex >= lastStepIndex ? undefined : SELLER_DELIVERY_STEPS[currentIndex + 1];
  const subtotal = order.items.reduce((sum, item) => sum + item.unitPriceKobo * item.quantity, 0);

  async function advance() {
    if (!next || busy) return;
    setBusy(true);
    onError(null);
    try {
      onUpdated(await postSellerDelivery(order.id, next, note));
      setNote("");
    } catch (err) {
      onError(err instanceof Error ? err.message : "Could not update this order.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl border border-[#ECE8E1] bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-xs font-bold text-[#111111]">{order.orderCode}</p>
          <p className="text-xs text-[#6E6A63]">{new Date(order.createdAt).toLocaleString("en-NG")}</p>
        </div>
        <span className="rounded-full border border-[#DED9D0] bg-[#F7F5F2] px-3 py-1 text-xs font-semibold text-[#111111]">
          {sellerOrderStatusLabel(order)}
        </span>
      </div>

      {order.deliveryDeadline && next && (
        <p className="mt-3 text-xs font-semibold text-[#111111]">
          {order.sameState
            ? `Pack your items by ${new Date(order.deliveryDeadline).toLocaleString("en-NG")}. Items not packed in time are cancelled and refunded.`
            : `Take your items to a collection centre by ${new Date(order.deliveryDeadline).toLocaleString("en-NG")}. Items not handed over in time are cancelled and refunded.`}
        </p>
      )}

      {/* Buyer details are never shown to sellers. OgoBest handles delivery from the collection centre. */}
      <div className="mt-4 grid gap-4 text-xs text-[#4D4942] sm:grid-cols-2">
        <div>
          <p className="font-semibold text-[#111111]">Your items</p>
          <ul className="mt-1 space-y-1">
            {order.items.map((item) => (
              <li key={`${item.sku}-${item.productId}`}>
                {item.quantity} × {item.name} ({item.size}, {item.color})
              </li>
            ))}
          </ul>
          <p className="mt-1 font-semibold text-[#111111]">Your share: {formatNaira(subtotal)}</p>
        </div>
      </div>

      <RiderStatusCard orderCode={order.orderCode} rider={order.rider} />

      {order.riderEvents.length > 0 && (
        <ol className="mt-4 space-y-1 border-l border-[#DED9D0] pl-3 text-xs text-[#6E6A63]">
          {order.riderEvents.map((event) => (
            <li key={`${event.label}-${event.at}`}>
              <span className="font-semibold text-[#111111]">{event.label}</span> · {new Date(event.at).toLocaleString("en-NG")}
            </li>
          ))}
        </ol>
      )}

      {order.delivery.history.length > 0 && (
        <ol className="mt-4 space-y-1 border-l border-[#DED9D0] pl-3 text-xs text-[#6E6A63]">
          {order.delivery.history.map((event) => (
            <li key={event.timestamp}>
              <span className="font-semibold text-[#111111]">{SELLER_DELIVERY_LABELS[event.status]}</span> ·{" "}
              {new Date(event.timestamp).toLocaleString("en-NG")}
              {event.note && <span> — {event.note}</span>}
            </li>
          ))}
        </ol>
      )}

      {next && !order.readyToPack ? (
        <p className="mt-4 text-xs font-semibold text-[#6E6A63]">
          Packing starts once OgoBest confirms this customer&apos;s payment. You will see the packing button here then.
        </p>
      ) : next ? (
        <div className="mt-4 flex flex-wrap items-end gap-2">
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Optional note (e.g. rider name)"
            maxLength={300}
            className="h-10 min-w-[12rem] flex-1 rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-3 text-xs text-[#111111]"
          />
          <button
            type="button"
            onClick={advance}
            disabled={busy}
            className="h-10 rounded-full bg-[#111111] px-5 text-xs font-semibold text-white hover:bg-[#2A2A2A] disabled:opacity-60"
          >
            Mark as {SELLER_DELIVERY_LABELS[next]}
          </button>
        </div>
      ) : current === "cancelled" ? (
        <p className="mt-4 text-xs font-semibold text-red-700">
          Cancelled: the delivery deadline passed. The customer is being refunded.
        </p>
      ) : current === "packed" && order.sameState ? (
        <p className="mt-4 text-xs font-semibold text-[#6E6A63]">Packed. Waiting for a rider to collect from your shop.</p>
      ) : current === "at_collection_centre" ? (
        <p className="mt-4 text-xs font-semibold text-[#6E6A63]">Waiting for OgoBest to confirm collection.</p>
      ) : current === "collected" ? (
        <p className="mt-4 text-xs font-semibold text-emerald-700">Collected by OgoBest.</p>
      ) : (
        <p className="mt-4 text-xs font-semibold text-emerald-700">Delivered</p>
      )}
    </div>
  );
}

const RIDER_STAGE: Record<SellerRiderView["stage"], { status: string; tone: DotTone; footer: string }> = {
  accepted: { status: "rider accepted", tone: "waiting", footer: "Waiting to collect from your shop" },
  collected: { status: "picked up", tone: "active", footer: "On the way to the customer" },
  out_for_delivery: { status: "out for delivery", tone: "active", footer: "With the rider for the customer" },
  delivered: { status: "delivered", tone: "ready", footer: "Delivered to the customer" },
};

/** The rider's status for this order, in the same card style as the rider and customer tracking. */
function RiderStatusCard({ orderCode, rider }: { orderCode: string; rider?: SellerRiderView }) {
  if (!rider) {
    return (
      <div className="mt-4">
        <TrackingCard
          code={orderCode}
          location="No rider has accepted this order yet"
          status="waiting for rider"
          active={false}
          tone="idle"
          footer="You will see the rider here as soon as one accepts"
        />
      </div>
    );
  }
  const stage = RIDER_STAGE[rider.stage];
  return (
    <div className="mt-4 space-y-3">
      <TrackingCard
        code={orderCode}
        location={`Rider: ${rider.name}`}
        status={stage.status}
        active={stage.tone === "active"}
        tone={stage.tone}
        footer={stage.footer}
      />
      {rider.phone && (
        <a
          href={`tel:${rider.phone}`}
          className="inline-flex h-10 items-center rounded-full border border-[#DED9D0] px-5 text-xs font-semibold text-[#111111] hover:bg-[#F7F5F2]"
        >
          Call rider {rider.phone}
        </a>
      )}
    </div>
  );
}

function stepIndex(status: SellerDeliveryStatus): number {
  return SELLER_DELIVERY_STEPS.indexOf(status);
}
