"use client";

import { useMemo, useState } from "react";
import { Search, Trash2, X } from "lucide-react";
import { TRACKING_STAGE_LABELS } from "@/lib/constants/store";
import { formatTrackingDate } from "@/lib/tracking/tracking-service";
import { formatNaira } from "@/lib/utils/currency";
import type { Order } from "@/types/store";

interface AdminOrdersPanelProps {
  orders: Order[];
  /** Opens the tracking page for an order. */
  onOpenOrder: (orderId: string) => void;
  onDeleteOrder: (orderId: string) => Promise<void>;
  /** Omit on filtered views so "Clear all" cannot delete orders outside the view. */
  onClearAllOrders?: () => Promise<number>;
}

/** Local calendar day of an ISO timestamp, as YYYY-MM-DD (for the date filters). */
function localDayKey(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function AdminOrdersPanel({
  orders,
  onOpenOrder,
  onDeleteOrder,
  onClearAllOrders,
}: AdminOrdersPanelProps) {
  const [filter, setFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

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

  function closeDialog() {
    if (busy) return;
    setPendingDelete(null);
    setShowClearAll(false);
    setDialogError(null);
  }

  async function confirmDeleteOne() {
    if (!pendingDelete) return;
    setBusy(true);
    setDialogError(null);
    try {
      await onDeleteOrder(pendingDelete.id);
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
      await onClearAllOrders?.();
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
            {onClearAllOrders && <button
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
            </button>}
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

      {/* Orders list. Clicking an order opens its tracking page. */}
      <div className="space-y-3">
        {filteredOrders.length === 0 && (
          <p className="rounded-2xl border border-dashed border-[#DED9D0] p-6 text-center text-xs text-[#6E6A63]">
            No orders match these filters.
          </p>
        )}
        {filteredOrders.map((order) => (
          <div
            key={order.id}
            className="flex items-stretch gap-2 rounded-2xl border border-[#ECE8E1] bg-surface transition hover:border-[#111111]/50"
          >
            <button
              type="button"
              onClick={() => onOpenOrder(order.id)}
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
                    ? "Pickup"
                    : order.deliveryZone === "interstate"
                      ? "Interstate"
                      : "Delivery"}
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
        ))}
      </div>
    </div>
  );
}
