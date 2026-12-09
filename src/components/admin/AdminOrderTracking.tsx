"use client";

import Link from "next/link";
import { useState } from "react";
import {
  CheckCircle2,
  ExternalLink,
  MapPin,
  Send,
  Truck,
} from "lucide-react";
import { TRACKING_STAGE_LABELS } from "@/lib/constants/store";
import { formatTrackingDate } from "@/lib/tracking/tracking-service";
import { formatNaira } from "@/lib/utils/currency";
import type {
  CarrierInfo,
  Order,
  PaymentStatus,
  TrackingStatus,
} from "@/types/store";

interface AdminOrderTrackingProps {
  order: Order;
  onUpdatePaymentStatus: (orderId: string, status: PaymentStatus) => void;
  onPushTrackingUpdate: (params: {
    orderId: string;
    status: TrackingStatus;
    location: string;
    note?: string;
    estimatedDelivery?: string;
    carrierInfo?: CarrierInfo;
  }) => void;
}

const LOCATION_PRESETS = [
  "Packed at OgoBest Boutique, Ogbete Main Market",
  "Dispatched from Holy Ghost Park, Enugu",
  "In Transit — New Haven / Independence Layout",
  "Sent via Peace Mass Transit Waybill",
  "Ready for Pickup at Ogbete Main Market",
];

const TRACKING_OPTIONS: TrackingStatus[] = [
  "order_placed",
  "payment_confirmed",
  "packed",
  "dispatched",
  "in_transit",
  "out_for_delivery",
  "ready_for_pickup",
  "delivered",
  "picked_up",
  "cancelled",
];

/** Live tracking and payment editor for one order. Mounted per order (keyed by id). */
export function AdminOrderTracking({
  order,
  onUpdatePaymentStatus,
  onPushTrackingUpdate,
}: AdminOrderTrackingProps) {
  const [nextStatus, setNextStatus] = useState<TrackingStatus>(order.trackingStatus);
  const [nextLocation, setNextLocation] = useState<string>(
    order.currentLocation ?? LOCATION_PRESETS[0],
  );
  const [nextNote, setNextNote] = useState("");
  const [nextEta, setNextEta] = useState(order.estimatedDelivery ?? "");
  const [riderName, setRiderName] = useState(order.carrierInfo?.riderName ?? "");
  const [riderPhone, setRiderPhone] = useState(order.carrierInfo?.riderPhone ?? "");
  const [courierName, setCourierName] = useState(order.carrierInfo?.courierName ?? "");
  const [waybillNumber, setWaybillNumber] = useState(order.carrierInfo?.waybillNumber ?? "");
  const [savedNotice, setSavedNotice] = useState(false);

  function handlePushUpdate(event: React.FormEvent) {
    event.preventDefault();
    if (!nextLocation.trim()) return;

    onPushTrackingUpdate({
      orderId: order.id,
      status: nextStatus,
      location: nextLocation.trim(),
      note: nextNote.trim() || undefined,
      estimatedDelivery: nextEta.trim() || undefined,
      carrierInfo: {
        riderName: riderName.trim() || undefined,
        riderPhone: riderPhone.trim() || undefined,
        courierName: courierName.trim() || undefined,
        waybillNumber: waybillNumber.trim() || undefined,
      },
    });
    setNextNote("");
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  }

  return (
    <div className="rounded-2xl border border-[#ECE8E1] bg-surface p-6">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#ECE8E1] pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-base font-extrabold text-[#111111]">
              {order.orderCode}
            </span>
            <Link
              href={`/orders/${order.id}`}
              target="_blank"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#6E6A63] hover:text-[#111111]"
            >
              Customer View
              <ExternalLink className="h-3 w-3" />
            </Link>
          </div>
          <p className="mt-1 text-xs text-[#5D5952]">
            {order.customer.fullName} · {order.customer.phone} ·{" "}
            {formatNaira(order.totalKobo)}
          </p>
          <p className="mt-1 text-xs text-[#6E6A63]">
            Current stage: {TRACKING_STAGE_LABELS[order.trackingStatus]}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {order.paymentStatus !== "paid" && (
            <button
              type="button"
              onClick={() => onUpdatePaymentStatus(order.id, "paid")}
              className="inline-flex items-center gap-1.5 rounded-full bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-800"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Confirm Payment
            </button>
          )}
        </div>
      </div>

      {/* Push Live Delivery / Location Update Form */}
      <form onSubmit={handlePushUpdate} className="mt-5 space-y-4">
        <div className="flex items-center gap-2">
          <Truck className="h-4 w-4 text-[#111111]" />
          <h3 className="font-sans text-sm font-bold text-[#111111]">
            Push Live Delivery / Location Update
          </h3>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-[#111111]">
              Tracking Stage
            </label>
            <select
              value={nextStatus}
              onChange={(e) => setNextStatus(e.target.value as TrackingStatus)}
              className="mt-1.5 h-10 w-full rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-3 text-xs font-semibold text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
            >
              {TRACKING_OPTIONS.map((status) => (
                <option key={status} value={status}>
                  {TRACKING_STAGE_LABELS[status]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#111111]">
              Estimated Arrival (ETA)
            </label>
            <input
              type="text"
              value={nextEta}
              onChange={(e) => setNextEta(e.target.value)}
              placeholder="e.g. Today · 3:00 PM"
              className="mt-1.5 h-10 w-full rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-3 text-xs text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#111111]">
            Current Location (Shown live to customer)
          </label>
          <div className="relative mt-1.5">
            <MapPin className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#6E6A63]" />
            <input
              type="text"
              required
              value={nextLocation}
              onChange={(e) => setNextLocation(e.target.value)}
              placeholder="e.g. Approaching New Haven Junction, Enugu"
              className="h-10 w-full rounded-xl border border-[#DED9D0] bg-[#F7F5F2] pr-3 pl-9 text-xs text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
            />
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {LOCATION_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setNextLocation(preset)}
                className="rounded-full border border-[#ECE8E1] bg-[#F7F5F2] px-2.5 py-1 text-[10px] font-medium text-[#5D5952] hover:border-[#111111] hover:text-[#111111]"
              >
                {preset}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-3 rounded-xl border border-[#ECE8E1] bg-[#F7F5F2] p-4 sm:grid-cols-2">
          <div>
            <label className="block text-[11px] font-semibold text-[#6E6A63]">
              Rider / Dispatch Person
            </label>
            <input
              type="text"
              value={riderName}
              onChange={(e) => setRiderName(e.target.value)}
              placeholder="e.g. Chukwudi Eze"
              className="mt-1 h-9 w-full rounded-lg border border-[#DED9D0] bg-white px-3 text-xs text-[#111111]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#6E6A63]">
              Rider Phone
            </label>
            <input
              type="text"
              value={riderPhone}
              onChange={(e) => setRiderPhone(e.target.value)}
              placeholder="+234 806..."
              className="mt-1 h-9 w-full rounded-lg border border-[#DED9D0] bg-white px-3 text-xs text-[#111111]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#6E6A63]">
              Courier / Transport Park
            </label>
            <input
              type="text"
              value={courierName}
              onChange={(e) => setCourierName(e.target.value)}
              placeholder="e.g. Peace Mass Transit"
              className="mt-1 h-9 w-full rounded-lg border border-[#DED9D0] bg-white px-3 text-xs text-[#111111]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#6E6A63]">
              Waybill Number
            </label>
            <input
              type="text"
              value={waybillNumber}
              onChange={(e) => setWaybillNumber(e.target.value)}
              placeholder="e.g. PMT-EN-88412"
              className="mt-1 h-9 w-full rounded-lg border border-[#DED9D0] bg-white px-3 text-xs text-[#111111]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#111111]">
            Checkpoint Note (Optional)
          </label>
          <input
            type="text"
            value={nextNote}
            onChange={(e) => setNextNote(e.target.value)}
            placeholder="e.g. Rider called customer, arriving in 15 mins"
            className="mt-1.5 h-10 w-full rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-3 text-xs text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-full bg-[#111111] px-6 py-2.5 text-xs font-semibold text-white transition hover:bg-[#2A2A2A]"
          >
            <Send className="h-3.5 w-3.5" />
            Update Live Tracking
          </button>
          {savedNotice && (
            <span className="text-xs font-semibold text-emerald-700">
              Tracking updated — visible immediately on /track!
            </span>
          )}
        </div>
      </form>

      {/* Checkpoint log */}
      <div className="mt-6 border-t border-[#ECE8E1] pt-5">
        <p className="text-xs font-bold text-[#111111] uppercase">
          Checkpoint Log ({order.trackingHistory.length})
        </p>
        <ul className="mt-3 space-y-2.5 text-xs">
          {order.trackingHistory.map((ev, idx) => (
            <li
              key={`${ev.timestamp}-${idx}`}
              className="flex items-start justify-between gap-2 rounded-xl bg-[#F7F5F2] px-3.5 py-2.5"
            >
              <div>
                <p className="font-semibold text-[#111111]">{ev.title}</p>
                <p className="text-[#5D5952]">{ev.location}</p>
              </div>
              <span className="shrink-0 text-[11px] text-[#6E6A63]">
                {formatTrackingDate(ev.timestamp)}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
