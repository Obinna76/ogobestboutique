"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { confirmOrderReceived } from "@/lib/tracking/order-lookup";
import { RefundSection } from "@/components/tracking/RefundSection";
import { DeliveryRiderCard } from "@/components/tracking/DeliveryRiderCard";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  MapPin,
  MessageCircle,
  Navigation,
  Package,
  Phone,
  Store,
  Truck,
} from "lucide-react";
import { STORE_INFO, TRACKING_STAGE_LABELS } from "@/lib/constants/store";
import { SELLER_DELIVERY_LABELS } from "@/lib/sellers/delivery-steps";
import {
  formatTrackingDate,
  getActiveStepIndex,
  getTrackingStepsForOrder,
} from "@/lib/tracking/tracking-service";
import { formatNaira } from "@/lib/utils/currency";
import {
  buildTransferProofWhatsAppUrl,
  buildWhatsAppUrl,
} from "@/lib/utils/whatsapp";
import type { Order, PaymentStatus } from "@/types/store";

interface OrderTrackingViewProps {
  order: Order;
  /** "summary": the stage card and the order details. "details": the location card, checkpoint history and sellers. */
  view?: "summary" | "details";
}

/** Customer can confirm once the order is out for delivery or delivered, and payment is in. */
function canConfirmReceipt(order: Order): boolean {
  return (
    !order.completedAt &&
    order.paymentStatus === "paid" &&
    (order.trackingStatus === "out_for_delivery" || order.trackingStatus === "delivered")
  );
}

const PAYMENT_STATUS_BADGES: Record<
  PaymentStatus,
  { label: string; className: string }
> = {
  paid: {
    label: "Paid",
    className: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  awaiting_transfer: {
    label: "Awaiting Transfer",
    className: "bg-amber-50 text-amber-700 border-amber-200",
  },
  pay_on_delivery: {
    label: "Pay on Delivery",
    className: "bg-sky-50 text-sky-700 border-sky-200",
  },
  pay_on_pickup: {
    label: "Pay on Pickup",
    className: "bg-[#F7F5F2] text-[#111111] border-[#DED9D0]",
  },
  pending: {
    label: "Pending Payment",
    className: "bg-amber-50 text-amber-700 border-amber-200",
  },
  failed: {
    label: "Payment Failed",
    className: "bg-rose-50 text-rose-700 border-rose-200",
  },
  refunded: {
    label: "Refunded",
    className: "bg-stone-100 text-stone-700 border-stone-200",
  },
};

export function OrderTrackingView({ order, view = "summary" }: OrderTrackingViewProps) {
  const [completedAt, setCompletedAt] = useState(order.completedAt);
  const [confirming, setConfirming] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const showConfirm = !completedAt && canConfirmReceipt(order);

  async function handleConfirmReceived() {
    setConfirming(true);
    setConfirmError(null);
    try {
      setCompletedAt(await confirmOrderReceived(order.orderCode, order.customer.phone));
    } catch (err) {
      setConfirmError(err instanceof Error ? err.message : "Could not confirm receipt.");
    } finally {
      setConfirming(false);
    }
  }

  const steps = getTrackingStepsForOrder(order.fulfillmentType);
  const activeStepIndex = getActiveStepIndex(
    order.fulfillmentType,
    order.trackingStatus,
  );
  const progressPercent =
    steps.length > 1
      ? Math.round((activeStepIndex / (steps.length - 1)) * 100)
      : 100;

  const statusLabel = TRACKING_STAGE_LABELS[order.trackingStatus];
  const paymentBadge = PAYMENT_STATUS_BADGES[order.paymentStatus];

  const supportUrl = buildWhatsAppUrl(
    `Hello OgoBest Boutique! I need an update on Order *${order.orderCode}*.`,
  );

  const transferProofUrl = buildTransferProofWhatsAppUrl({
    orderCode: order.orderCode,
    totalKobo: order.totalKobo,
    customerName: order.customer.fullName,
  });

  return (
    <div className="space-y-6">
      {/* Top Dark Signature Tracking Cards (inspired by attached tracking UI) */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Card 1: Dark Location & Stylized Route Map Card (details page) */}
        {view === "details" && (
        <div className="relative flex min-h-[220px] flex-col justify-between overflow-hidden rounded-2xl bg-[#161616] p-6 text-white lg:col-span-6">
          {/* Stylized Vector Route Map Backdrop */}
          <svg
            aria-hidden="true"
            viewBox="0 0 420 220"
            className="pointer-events-none absolute inset-y-0 right-0 h-full w-[70%] opacity-85"
          >
            {/* Subtle city grid lines */}
            <path
              d="M60 0 V220 M140 0 V220 M220 0 V220 M300 0 V220 M0 55 H420 M0 115 H420 M0 175 H420"
              stroke="#262626"
              strokeWidth="1"
            />
            {/* Curved active route path */}
            <path
              d="M75 170 C 140 165, 175 105, 240 100 C 295 95, 330 60, 365 42"
              fill="none"
              stroke="#A3E635"
              strokeWidth="2.5"
              strokeDasharray="5 4"
            />
            {/* Origin Ring */}
            <circle cx="75" cy="170" r="8" fill="#2A2A2A" stroke="#A3E635" strokeWidth="2" />
            {/* Moving Checkpoint */}
            <circle cx="240" cy="100" r="14" fill="#A3E635" fillOpacity="0.18" />
            <circle cx="240" cy="100" r="5" fill="#A3E635" />
            {/* Destination Pin */}
            <circle cx="365" cy="42" r="9" fill="#A3E635" fillOpacity="0.22" />
            <circle cx="365" cy="42" r="4" fill="#FFFFFF" />
          </svg>

          <div className="relative z-10 max-w-xs">
            <p className="font-mono text-xs font-semibold tracking-wider text-white/75 uppercase">
              ORDER : {order.orderCode}
            </p>

            <div className="mt-5">
              <p className="text-[11px] text-white/55">Current Location</p>
              <div className="mt-1 flex items-start gap-2">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#A3E635]" />
                <p className="text-sm font-semibold leading-snug text-white">
                  {order.currentLocation}
                </p>
              </div>
            </div>
          </div>

          <div className="relative z-10 mt-6 flex items-end justify-between">
            <div>
              <p className="text-[11px] text-white/55">Status</p>
              <div className="mt-1 inline-flex items-center gap-2">
                <span className="relative flex h-2.5 w-2.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#A3E635] opacity-75" />
                  <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#A3E635]" />
                </span>
                <span className="text-xs font-semibold text-white lowercase">
                  {statusLabel}
                </span>
              </div>
            </div>

            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#111111] shadow-sm">
              <Navigation className="h-4 w-4" />
            </div>
          </div>
        </div>
        )}

        {/* Card 2: Dark Stage Progress & Carrier/Rider Card (summary page) */}
        {view === "summary" && (
        <div className="flex min-h-[220px] flex-col justify-between rounded-2xl bg-[#161616] p-6 text-white lg:col-span-6">
          <div className="flex items-center justify-between gap-3">
            <p className="font-mono text-xs font-semibold tracking-wider text-white/75 uppercase">
              ORDER : {order.orderCode}
            </p>
            <Link
              href={`/orders/${order.id}/details`}
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-semibold text-white transition hover:bg-white hover:text-[#111111]"
            >
              More details
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-base font-bold text-white sm:text-lg">
                {statusLabel}
              </p>
              {order.estimatedDelivery && (
                <p className="mt-0.5 text-xs text-white/65">
                  ETA: {order.estimatedDelivery}
                </p>
              )}
            </div>
          </div>

          {/* Carrier / Rider / Pickup Desk Info */}
          <div className="my-5 flex items-center justify-between gap-3 rounded-xl bg-white/[0.06] px-4 py-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#A3E635] text-xs font-extrabold text-[#111111]">
                {order.fulfillmentType === "pickup" ? (
                  <Store className="h-4 w-4" />
                ) : (
                  <Truck className="h-4 w-4" />
                )}
              </div>
              <div>
                <p className="text-xs font-semibold text-white">
                  {order.carrierInfo?.riderName ||
                    order.carrierInfo?.courierName ||
                    (order.fulfillmentType === "pickup"
                      ? "OgoBest Pickup Counter"
                      : "OgoBest Dispatch Team")}
                </p>
                <p className="text-[11px] text-white/65">
                  {order.carrierInfo?.waybillNumber
                    ? `Waybill: ${order.carrierInfo.waybillNumber}`
                    : order.carrierInfo?.courierName ||
                      "OgoBest boutique"}
                </p>
              </div>
            </div>

            {order.carrierInfo?.riderPhone && (
              <a
                href={`tel:${order.carrierInfo.riderPhone.replace(/\s+/g, "")}`}
                className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-[11px] font-bold text-[#111111] transition hover:bg-[#A3E635]"
              >
                <Phone className="h-3 w-3" />
                Call Rider
              </a>
            )}
          </div>

          {/* Horizontal Lime Progress Track */}
          <div>
            <div className="relative h-2 w-full rounded-full bg-white/15">
              <div
                className="h-2 rounded-full bg-[#A3E635] transition-all duration-500"
                style={{ width: `${progressPercent}%` }}
              />
              <div
                className="absolute top-1/2 flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-[#A3E635] text-[#111111] shadow-md transition-all duration-500"
                style={{ left: `${progressPercent}%` }}
              >
                {order.fulfillmentType === "pickup" ? (
                  <Package className="h-3.5 w-3.5" />
                ) : (
                  <Truck className="h-3.5 w-3.5" />
                )}
              </div>
            </div>

            <div className="mt-3 flex items-center justify-between gap-1 text-[10px] text-white/65 sm:text-[11px]">
              {steps.map((step, index) => (
                <span
                  key={step.key}
                  className={
                    index <= activeStepIndex
                      ? "font-semibold text-white"
                      : "text-white/45"
                  }
                >
                  {step.label}
                </span>
              ))}
            </div>
          </div>
        </div>
        )}
      </div>

      {/* Middle White Cards Row (Route Summary + Recipient & Payment) */}
      {view === "summary" && (
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="flex flex-col justify-between rounded-2xl border border-[#ECE8E1] bg-surface p-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[11px] font-semibold tracking-wider text-[#6E6A63] uppercase">
                Order received
              </p>
              <p className="mt-1 font-mono text-sm font-bold text-[#111111]">
                {order.orderCode}
              </p>
            </div>
            <span
              className={`h-2.5 w-2.5 rounded-full ${completedAt ? "bg-emerald-500" : "bg-[#84CC16]"}`}
            />
          </div>

          {completedAt ? (
            <p className="mt-4 rounded-xl bg-emerald-50 p-4 text-xs font-semibold text-emerald-700">
              Order completed. Thank you for shopping with OgoBest.
            </p>
          ) : showConfirm ? (
            <div className="mt-4 space-y-2.5 rounded-xl bg-[#F7F5F2] p-4 text-xs text-[#4D4942]">
              <p className="font-semibold text-[#111111]">Did you receive everything?</p>
              <p>
                Tap below to confirm. If you don&apos;t, we&apos;ll close this order automatically 3 days after delivery.
              </p>
              {confirmError && (
                <p role="alert" className="text-red-700">
                  {confirmError}
                </p>
              )}
              <button
                type="button"
                onClick={handleConfirmReceived}
                disabled={confirming}
                className="h-10 rounded-full bg-[#111111] px-5 text-xs font-semibold text-white hover:bg-[#2A2A2A] disabled:opacity-60"
              >
                {confirming ? "Confirming…" : "I received my order"}
              </button>
            </div>
          ) : (
            <p className="mt-4 text-xs text-[#5D5952]">
              Once your order is delivered, you can confirm you received it here.
            </p>
          )}
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-[#ECE8E1] bg-surface p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold tracking-wider text-[#6E6A63] uppercase">
                Recipient &amp; Payment
              </p>
              <p className="mt-1 text-sm font-bold text-[#111111]">
                {order.customer.fullName}
              </p>
              <p className="text-xs text-[#6E6A63]">{order.customer.phone}</p>
            </div>

            <span
              className={`rounded-full border px-3 py-1 text-[11px] font-semibold ${paymentBadge.className}`}
            >
              {paymentBadge.label}
            </span>
          </div>

          {order.deliveryAddress ? (
            <p className="mt-3 text-xs text-[#5D5952]">
              <span className="font-semibold text-[#111111]">Destination:</span>{" "}
              {order.deliveryAddress}
            </p>
          ) : (
            <p className="mt-3 text-xs text-[#5D5952]">
              <span className="font-semibold text-[#111111]">Pickup:</span>{" "}
              {STORE_INFO.address.full}
            </p>
          )}

          {order.paymentStatus === "awaiting_transfer" && (
            <a
              href={transferProofUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-[#111111] underline"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              Send Transfer Receipt on WhatsApp
            </a>
          )}
        </div>
      </div>
      )}

      {view === "summary" && (
      <DeliveryRiderCard
        carrier={order.carrierInfo}
        status={order.trackingStatus}
        orderCode={order.orderCode}
        buyerName={order.customer.fullName}
      />
      )}

      {/* Bottom Row: Timestamped Timeline + Package Items */}
      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        {view === "details" && (
        <>
        {/* Checkpoint History */}
        <div className="rounded-2xl border border-[#ECE8E1] bg-surface p-6 lg:col-span-7">
          <h2 className="font-sans text-base font-bold text-[#111111]">
            Delivery Checkpoint History
          </h2>

          <ol className="mt-6 space-y-6">
            {order.trackingHistory.map((event, index) => {
              const isLatest = index === 0;
              return (
                <li
                  key={`${event.status}-${event.timestamp}`}
                  className="relative flex gap-4"
                >
                  {/* Connector line */}
                  {index !== order.trackingHistory.length - 1 && (
                    <span
                      aria-hidden="true"
                      className="absolute top-6 left-[9px] h-[calc(100%+12px)] w-[1.5px] bg-[#ECE8E1]"
                    />
                  )}

                  <span
                    className={`relative z-10 mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                      isLatest
                        ? "bg-[#111111] ring-4 ring-[#A3E635]/40"
                        : "border border-[#DED9D0] bg-[#F7F5F2]"
                    }`}
                  >
                    {isLatest ? (
                      <CheckCircle2 className="h-3 w-3 text-[#A3E635]" />
                    ) : (
                      <span className="h-1.5 w-1.5 rounded-full bg-[#6E6A63]" />
                    )}
                  </span>

                  <div className="flex-1 pb-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="text-xs font-bold text-[#111111] sm:text-sm">
                        {event.title}
                      </p>
                      <span className="inline-flex items-center gap-1 text-[11px] text-[#6E6A63]">
                        <Clock className="h-3 w-3" />
                        {formatTrackingDate(event.timestamp)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs font-medium text-[#5D5952]">
                      {event.location}
                    </p>
                    {event.note && (
                      <p className="mt-1 text-xs text-[#6E6A63]">{event.note}</p>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </div>

        {/* Sellers in this order: each shop name, its state with a location icon, and its delivery status */}
        <div className="rounded-2xl border border-[#ECE8E1] bg-surface p-6 lg:col-span-5">
          <h2 className="font-sans text-base font-bold text-[#111111]">Sellers in this order</h2>
          {order.sellerIds && order.sellerIds.length > 0 ? (
            <ul className="mt-4 divide-y divide-[#ECE8E1]">
              {order.sellerIds.map((sellerId) => {
                const delivery = order.sellerDeliveries?.[sellerId];
                const location = order.sellerLocations?.[sellerId];
                return (
                  <li key={sellerId} className="flex items-start justify-between gap-3 py-3.5">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#111111]">{order.sellerNames?.[sellerId] ?? "Seller"}</p>
                      {location && (
                        <p className="mt-0.5 flex items-center gap-1 text-xs text-[#6E6A63]">
                          <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                          {location}
                        </p>
                      )}
                    </div>
                    <span className="shrink-0 rounded-full bg-[#F7F5F2] px-3 py-1 text-[11px] font-semibold text-[#111111]">
                      {SELLER_DELIVERY_LABELS[delivery?.status ?? "awaiting_packing"]}
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-4 text-xs text-[#6E6A63]">No sellers on this order.</p>
          )}
        </div>
        </>
        )}

        {/* Items & Support */}
        {view === "summary" && (
        <aside className="rounded-2xl border border-[#ECE8E1] bg-[#F7F5F2] p-6 lg:col-span-12">
          <h2 className="font-sans text-base font-bold text-[#111111]">
            Items in This Order
          </h2>

          {order.refunds && order.refunds.length > 0 && (
            <RefundSection orderCode={order.orderCode} phone={order.customer.phone} refunds={order.refunds} />
          )}

          <ul className="mt-4 divide-y divide-[#E4DFD6]">
            {order.items.map((item) => (
              <li key={item.sku} className="flex items-center gap-3.5 py-3.5">
                <div className="relative h-14 w-12 shrink-0 overflow-hidden rounded-lg bg-[#EFEDE8]">
                  <Image
                    src={item.imageUrl}
                    alt={item.name}
                    fill
                    sizes="48px"
                    className="object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/shop/product/${item.slug}`}
                    className="block truncate text-xs font-semibold text-[#111111] hover:underline sm:text-sm"
                  >
                    {item.name}
                  </Link>
                  <p className="text-xs text-[#6E6A63]">
                    {item.color} · Size {item.size} × {item.quantity}
                  </p>
                </div>
                <span className="text-xs font-semibold text-[#111111]">
                  {formatNaira(item.unitPriceKobo * item.quantity)}
                </span>
              </li>
            ))}
          </ul>

          <div className="mt-3 space-y-1.5 border-t border-[#E4DFD6] pt-4 text-xs">
            <div className="flex justify-between text-[#5D5952]">
              <span>Subtotal</span>
              <span>{formatNaira(order.subtotalKobo)}</span>
            </div>
            <div className="flex justify-between text-[#5D5952]">
              <span>
                {order.fulfillmentType === "pickup"
                  ? "In-Store Pickup"
                  : "Delivery Fee"}
              </span>
              <span>
                {order.deliveryFeeKobo === 0
                  ? "Free"
                  : formatNaira(order.deliveryFeeKobo)}
              </span>
            </div>
            <div className="flex justify-between pt-1.5 text-sm font-extrabold text-[#111111]">
              <span>Total</span>
              <span>{formatNaira(order.totalKobo)}</span>
            </div>
          </div>

          <a
            href={supportUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-5 flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#111111] px-5 text-xs font-semibold text-white transition hover:bg-[#2A2A2A]"
          >
            <MessageCircle className="h-4 w-4" />
            WhatsApp Support ({STORE_INFO.phoneDisplay})
          </a>
        </aside>
        )}
      </div>
    </div>
  );
}
