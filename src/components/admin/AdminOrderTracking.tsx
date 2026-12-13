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
import {
  defaultLocationFor,
  isSameStateOrder,
  nextStageFor,
} from "@/lib/tracking/stage-path";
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
  onHandToTransport: (params: {
    orderId: string;
    carrierInfo: CarrierInfo;
    inTransitLocation: string;
  }) => void;
}

const LOCATION_PRESETS = [
  "Packed at OgoBest Boutique",
  "Dispatched from the boutique",
  "In Transit — New Haven / Independence Layout",
  "Sent via Peace Mass Transit Waybill",
  "Ready for pickup at the boutique",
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

/** Live tracking and payment editor for one order. Mounted per order and stage (keyed), so it re-reads after automatic steps. */
export function AdminOrderTracking({
  order,
  onUpdatePaymentStatus,
  onPushTrackingUpdate,
  onHandToTransport,
}: AdminOrderTrackingProps) {
  // The stage the admin is expected to reach next. Pre-filled so the admin only adds details.
  const expectedStage = nextStageFor(order);
  const [nextStatus, setNextStatus] = useState<TrackingStatus>(expectedStage ?? order.trackingStatus);
  const [nextLocation, setNextLocation] = useState<string>(
    expectedStage
      ? defaultLocationFor(expectedStage, order) || LOCATION_PRESETS[0]
      : (order.currentLocation ?? LOCATION_PRESETS[0]),
  );
  const [nextNote, setNextNote] = useState("");
  const [nextEta, setNextEta] = useState(order.estimatedDelivery ?? "");
  const [riderName, setRiderName] = useState(order.carrierInfo?.riderName ?? "");
  const [riderPhone, setRiderPhone] = useState(order.carrierInfo?.riderPhone ?? "");
  const [courierName, setCourierName] = useState(order.carrierInfo?.courierName ?? "");
  const [waybillNumber, setWaybillNumber] = useState(order.carrierInfo?.waybillNumber ?? "");
  const [inTransitLocation, setInTransitLocation] = useState(defaultLocationFor("in_transit", order));
  const [savedNotice, setSavedNotice] = useState(false);
  const [handoverError, setHandoverError] = useState<string | null>(null);

  const showHandover = !isSameStateOrder(order) && order.trackingStatus === "packed";

  function handleStageChange(status: TrackingStatus) {
    setNextStatus(status);
    const suggested = defaultLocationFor(status, order);
    if (suggested) setNextLocation(suggested);
  }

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

  function handleHandover() {
    if (!inTransitLocation.trim()) {
      setHandoverError("Enter where the goods are now.");
      return;
    }
    setHandoverError(null);
    onHandToTransport({
      orderId: order.id,
      carrierInfo: {
        riderName: riderName.trim() || undefined,
        riderPhone: riderPhone.trim() || undefined,
        courierName: courierName.trim() || undefined,
        waybillNumber: waybillNumber.trim() || undefined,
      },
      inTransitLocation: inTransitLocation.trim(),
    });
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
            {expectedStage && <> · Next: {TRACKING_STAGE_LABELS[expectedStage]}</>}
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

      {showHandover && (
        <div className="mt-5 space-y-3 rounded-xl border border-[#ECE8E1] bg-[#F7F5F2] p-4">
          <p className="text-xs font-bold text-[#111111]">Handed to transport</p>
          <p className="text-[11px] text-[#5D5952]">
            Packed and ready to leave the boutique for another state. Add the transport
            details, then confirm. This records Dispatched and In Transit for the customer.
          </p>
          <div>
            <label className="block text-[11px] font-semibold text-[#6E6A63]">Where the goods are now</label>
            <input
              type="text"
              value={inTransitLocation}
              onChange={(e) => setInTransitLocation(e.target.value)}
              className="mt-1 h-9 w-full rounded-lg border border-[#DED9D0] bg-white px-3 text-xs text-[#111111]"
            />
          </div>
          {handoverError && (
            <p role="alert" className="text-xs text-red-700">
              {handoverError}
            </p>
          )}
          <button
            type="button"
            onClick={handleHandover}
            className="inline-flex items-center gap-2 rounded-full bg-[#111111] px-5 py-2 text-xs font-semibold text-white transition hover:bg-[#2A2A2A]"
          >
            <Truck className="h-3.5 w-3.5" />
            Handed to transport
          </button>
        </div>
      )}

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
              onChange={(e) => handleStageChange(e.target.value as TrackingStatus)}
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
              placeholder="e.g. Approaching Ikeja, Lagos"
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
                <p className="font-semibold text-[#111111]">
                  {ev.title}
                  {ev.automatic && (
                    <span className="ml-2 rounded-full bg-white px-2 py-0.5 text-[9px] font-semibold text-[#6E6A63] uppercase">
                      Automatic
                    </span>
                  )}
                </p>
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
