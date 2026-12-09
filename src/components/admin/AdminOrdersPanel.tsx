"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  CheckCircle2,
  ExternalLink,
  MapPin,
  Search,
  Send,
  Trash2,
  Truck,
  X,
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

interface AdminOrdersPanelProps {
  orders: Order[];
  initialSelectedOrderId?: string | null;
  onUpdatePaymentStatus: (orderId: string, status: PaymentStatus) => void;
  onPushTrackingUpdate: (params: {
    orderId: string;
    status: TrackingStatus;
    location: string;
    note?: string;
    estimatedDelivery?: string;
    carrierInfo?: CarrierInfo;
  }) => void;
  onDeleteOrder: (orderId: string) => Promise<void>;
  onClearAllOrders: () => Promise<number>;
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

/** Local calendar day of an ISO timestamp, as YYYY-MM-DD (for the date filters). */
function localDayKey(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function AdminOrdersPanel({
  orders,
  initialSelectedOrderId,
  onUpdatePaymentStatus,
  onPushTrackingUpdate,
  onDeleteOrder,
  onClearAllOrders,
}: AdminOrdersPanelProps) {
  const [filter, setFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [selectedId, setSelectedId] = useState<string>(
    initialSelectedOrderId || orders[0]?.id || "",
  );

  const [pendingDelete, setPendingDelete] = useState<Order | null>(null);
  const [showClearAll, setShowClearAll] = useState(false);
  const [busy, setBusy] = useState(false);
  const [dialogError, setDialogError] = useState<string | null>(null);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((order) => {
      if (filter === "awaiting_transfer" && order.paymentStatus !== "awaiting_transfer")
        return false;
      if (filter === "paid" && order.paymentStatus !== "paid") return false;
      if (filter === "pickup" && order.fulfillmentType !== "pickup") return false;
      if (
        filter === "in_transit" &&
        order.trackingStatus !== "in_transit" &&
        order.trackingStatus !== "out_for_delivery" &&
        order.trackingStatus !== "dispatched"
      )
        return false;

      if (dateFrom || dateTo) {
        const day = localDayKey(order.createdAt);
        if (dateFrom && day < dateFrom) return false;
        if (dateTo && day > dateTo) return false;
      }

      if (q) {
        return (
          order.orderCode.toLowerCase().includes(q) ||
          order.customer.fullName.toLowerCase().includes(q) ||
          order.customer.phone.includes(q)
        );
      }
      return true;
    });
  }, [orders, filter, search, dateFrom, dateTo]);

  const selectedOrder =
    orders.find((o) => o.id === selectedId) ?? filteredOrders[0] ?? orders[0];

  const [nextStatus, setNextStatus] = useState<TrackingStatus>(
    selectedOrder?.trackingStatus ?? "packed",
  );
  const [nextLocation, setNextLocation] = useState<string>(
    selectedOrder?.currentLocation ?? LOCATION_PRESETS[0],
  );
  const [nextNote, setNextNote] = useState("");
  const [nextEta, setNextEta] = useState(
    selectedOrder?.estimatedDelivery ?? "",
  );
  const [riderName, setRiderName] = useState(
    selectedOrder?.carrierInfo?.riderName ?? "",
  );
  const [riderPhone, setRiderPhone] = useState(
    selectedOrder?.carrierInfo?.riderPhone ?? "",
  );
  const [courierName, setCourierName] = useState(
    selectedOrder?.carrierInfo?.courierName ?? "",
  );
  const [waybillNumber, setWaybillNumber] = useState(
    selectedOrder?.carrierInfo?.waybillNumber ?? "",
  );
  const [savedNotice, setSavedNotice] = useState(false);

  function selectOrder(order: Order) {
    setSelectedId(order.id);
    setNextStatus(order.trackingStatus);
    setNextLocation(order.currentLocation);
    setNextEta(order.estimatedDelivery ?? "");
    setRiderName(order.carrierInfo?.riderName ?? "");
    setRiderPhone(order.carrierInfo?.riderPhone ?? "");
    setCourierName(order.carrierInfo?.courierName ?? "");
    setWaybillNumber(order.carrierInfo?.waybillNumber ?? "");
    setNextNote("");
    setSavedNotice(false);
  }

  function handlePushUpdate(event: React.FormEvent) {
    event.preventDefault();
    if (!selectedOrder || !nextLocation.trim()) return;

    onPushTrackingUpdate({
      orderId: selectedOrder.id,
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

  function closeDialog() {
    if (busy) return;
    setPendingDelete(null);
    setShowClearAll(false);
    setDialogError(null);
  }

  async function confirmDeleteOne() {
    if (!pendingDelete) return;
    const target = pendingDelete;
    setBusy(true);
    setDialogError(null);
    try {
      await onDeleteOrder(target.id);
      if (selectedOrder?.id === target.id) {
        const next = filteredOrders.find((o) => o.id !== target.id);
        if (next) selectOrder(next);
      }
      setPendingDelete(null);
    } catch (error) {
      setDialogError(error instanceof Error ? error.message : "Could not delete the order.");
    } finally {
      setBusy(false);
    }
  }

  async function confirmClearAll() {
    setBusy(true);
    setDialogError(null);
    try {
      await onClearAllOrders();
      setSelectedId("");
      setShowClearAll(false);
    } catch (error) {
      setDialogError(error instanceof Error ? error.message : "Could not clear the orders.");
    } finally {
      setBusy(false);
    }
  }

  const dialogOpen = pendingDelete !== null || showClearAll;

  return (
    <div className="space-y-6">
      {/* Confirmation pop-up */}
      {dialogOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#ECE8E1] bg-surface p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <h3 id="confirm-title" className="font-sans text-base font-bold text-[#111111]">
                {showClearAll ? "Delete all orders?" : "Delete this order?"}
              </h3>
              <button
                type="button"
                onClick={closeDialog}
                disabled={busy}
                aria-label="Close"
                className="rounded-full p-1 text-[#6E6A63] hover:bg-[#F7F5F2] disabled:opacity-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-3 text-sm text-[#5D5952]">
              {showClearAll
                ? `This permanently deletes all ${orders.length} order(s). This cannot be undone.`
                : `Order ${pendingDelete?.orderCode} for ${pendingDelete?.customer.fullName} will be permanently deleted. This cannot be undone.`}
            </p>

            {dialogError && (
              <p role="alert" className="mt-4 rounded-xl bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                {dialogError}
              </p>
            )}

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={closeDialog}
                disabled={busy}
                className="rounded-full border border-[#DED9D0] px-4 py-2 text-xs font-semibold text-[#111111] hover:border-[#111111] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={showClearAll ? confirmClearAll : confirmDeleteOne}
                disabled={busy}
                className="rounded-full bg-red-700 px-4 py-2 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-60"
              >
                {busy ? "Deleting…" : showClearAll ? "Delete all" : "Delete order"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Filter & Search Toolbar */}
      <div className="space-y-4 rounded-2xl border border-[#ECE8E1] bg-surface p-4">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: "all", label: `All (${orders.length})` },
              { id: "awaiting_transfer", label: "Awaiting Transfer" },
              { id: "paid", label: "Paid" },
              { id: "in_transit", label: "In Transit" },
              { id: "pickup", label: "Store Pickup" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  filter === tab.id
                    ? "bg-[#111111] text-white"
                    : "bg-[#F7F5F2] text-[#111111] hover:bg-[#ECE8E1]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative sm:w-56">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#6E6A63]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search order ID, name, phone..."
                className="h-9 w-full rounded-lg border border-[#DED9D0] bg-[#F7F5F2] pr-3 pl-9 text-xs text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                setDialogError(null);
                setShowClearAll(true);
              }}
              disabled={orders.length === 0}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-red-200 px-4 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-40"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear all orders
            </button>
          </div>
        </div>

        {/* Date filter */}
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-[11px] font-semibold text-[#6E6A63]">
            From
            <input
              type="date"
              value={dateFrom}
              max={dateTo || undefined}
              onChange={(e) => setDateFrom(e.target.value)}
              className="mt-1 block h-9 rounded-lg border border-[#DED9D0] bg-[#F7F5F2] px-2.5 text-xs text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
            />
          </label>
          <label className="text-[11px] font-semibold text-[#6E6A63]">
            To
            <input
              type="date"
              value={dateTo}
              min={dateFrom || undefined}
              onChange={(e) => setDateTo(e.target.value)}
              className="mt-1 block h-9 rounded-lg border border-[#DED9D0] bg-[#F7F5F2] px-2.5 text-xs text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
            />
          </label>
          {(dateFrom || dateTo) && (
            <button
              type="button"
              onClick={() => {
                setDateFrom("");
                setDateTo("");
              }}
              className="h-9 rounded-full px-3 text-xs font-semibold text-[#111111] hover:underline"
            >
              Clear dates
            </button>
          )}
          <p className="ml-auto text-xs text-[#6E6A63]">
            Showing {filteredOrders.length} of {orders.length}
          </p>
        </div>
      </div>

      {/* Master-Detail Grid */}
      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        {/* Orders List */}
        <div className="space-y-3 lg:col-span-5">
          {filteredOrders.length === 0 && (
            <p className="rounded-2xl border border-dashed border-[#DED9D0] p-6 text-center text-xs text-[#6E6A63]">
              No orders match these filters.
            </p>
          )}
          {filteredOrders.map((order) => {
            const isSelected = selectedOrder?.id === order.id;
            return (
              <div
                key={order.id}
                className={`flex items-stretch gap-2 rounded-2xl border transition ${
                  isSelected
                    ? "border-[#111111] bg-[#F7F5F2]"
                    : "border-[#ECE8E1] bg-surface hover:border-[#111111]/50"
                }`}
              >
                <button
                  type="button"
                  onClick={() => selectOrder(order)}
                  className="min-w-0 flex-1 p-4 text-left"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-[#111111]">
                      {order.orderCode}
                    </span>
                    <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#111111] shadow-2xs">
                      {TRACKING_STAGE_LABELS[order.trackingStatus]}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm font-bold text-[#111111]">
                    {order.customer.fullName}
                  </p>
                  <div className="mt-1 flex items-center justify-between text-xs text-[#6E6A63]">
                    <span>
                      {order.fulfillmentType === "pickup"
                        ? "Ogbete Pickup"
                        : order.deliveryZone === "interstate"
                          ? "Interstate"
                          : "Enugu Delivery"}
                    </span>
                    <span className="font-semibold text-[#111111]">
                      {formatNaira(order.totalKobo)}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-[#9E9990]">
                    {formatTrackingDate(order.createdAt)}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDialogError(null);
                    setPendingDelete(order);
                  }}
                  aria-label={`Delete order ${order.orderCode}`}
                  title="Delete order"
                  className="flex w-11 shrink-0 items-center justify-center rounded-r-2xl text-[#6E6A63] hover:bg-red-50 hover:text-red-700"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            );
          })}
        </div>

        {/* Live Tracking & Payment Editor */}
        {selectedOrder && (
          <div className="rounded-2xl border border-[#ECE8E1] bg-surface p-6 lg:col-span-7">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#ECE8E1] pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-base font-extrabold text-[#111111]">
                    {selectedOrder.orderCode}
                  </span>
                  <Link
                    href={`/orders/${selectedOrder.id}`}
                    target="_blank"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#6E6A63] hover:text-[#111111]"
                  >
                    Customer View
                    <ExternalLink className="h-3 w-3" />
                  </Link>
                </div>
                <p className="mt-1 text-xs text-[#5D5952]">
                  {selectedOrder.customer.fullName} ·{" "}
                  {selectedOrder.customer.phone} ·{" "}
                  {formatNaira(selectedOrder.totalKobo)}
                </p>
              </div>

              {/* Quick Payment Confirmation Actions */}
              <div className="flex flex-wrap gap-2">
                {selectedOrder.paymentStatus !== "paid" && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdatePaymentStatus(selectedOrder.id, "paid")
                    }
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
                    onChange={(e) =>
                      setNextStatus(e.target.value as TrackingStatus)
                    }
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

            {/* Recent Checkpoints */}
            <div className="mt-6 border-t border-[#ECE8E1] pt-5">
              <p className="text-xs font-bold text-[#111111] uppercase">
                Checkpoint Log ({selectedOrder.trackingHistory.length})
              </p>
              <ul className="mt-3 space-y-2.5 text-xs">
                {selectedOrder.trackingHistory.map((ev, idx) => (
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
        )}
      </div>
    </div>
  );
}
