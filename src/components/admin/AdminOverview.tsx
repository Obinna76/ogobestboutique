"use client";

import Image from "next/image";
import { useMemo, useState } from "react";
import {
  ArrowUpRight,
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Package,
  Search,
} from "lucide-react";
import { formatNaira } from "@/lib/utils/currency";
import { getProductTotalStock } from "@/lib/utils/catalog";
import { formatTrackingDate } from "@/lib/tracking/tracking-service";
import type { Order, PaymentMethod, Product } from "@/types/store";

interface AdminOverviewProps {
  products: Product[];
  orders: Order[];
  onManageOrder: (orderId: string) => void;
  onGoToOrders: () => void;
}

const CHART_SERIES: Record<
  string,
  {
    labels: string[];
    sales: number[];
    orders: number[];
    highlightIdx: number;
  }
> = {
  "1d": {
    labels: ["8am", "10am", "12pm", "2pm", "4pm", "6pm"],
    sales: [42, 68, 55, 84, 72, 90],
    orders: [30, 48, 40, 62, 54, 65],
    highlightIdx: 3,
  },
  "7d": {
    labels: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
    sales: [48, 62, 54, 78, 86, 94, 64],
    orders: [34, 45, 39, 58, 64, 72, 46],
    highlightIdx: 5,
  },
  "30d": {
    labels: ["W1", "W2", "W3", "W4"],
    sales: [52, 68, 64, 88],
    orders: [38, 50, 48, 68],
    highlightIdx: 3,
  },
  "12m": {
    labels: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
    sales: [56, 65, 58, 52, 72, 64, 62, 76, 54, 60, 74, 68],
    orders: [48, 42, 44, 38, 58, 52, 46, 56, 48, 54, 42, 50],
    highlightIdx: 7,
  },
};

const CHANNEL_BADGE: Record<PaymentMethod, { label: string; style: string }> = {
  paystack: {
    label: "Paystack",
    style: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  bank_transfer: {
    label: "Transfer",
    style: "bg-amber-50 text-amber-700 border-amber-200",
  },
  pay_on_delivery: {
    label: "On Delivery",
    style: "bg-sky-50 text-sky-700 border-sky-200",
  },
  pay_on_pickup: {
    label: "Pickup",
    style: "bg-[#F7F5F2] text-[#111111] border-[#DED9D0]",
  },
};

function buildSmoothPath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const curr = points[i];
    const next = points[i + 1];
    const midX = (curr.x + next.x) / 2;
    d += ` C ${midX} ${curr.y}, ${midX} ${next.y}, ${next.x} ${next.y}`;
  }
  return d;
}

export function AdminOverview({
  products,
  orders,
  onManageOrder,
  onGoToOrders,
}: AdminOverviewProps) {
  const [timeframe, setTimeframe] = useState<"1d" | "7d" | "30d" | "12m">("12m");
  const [txSearch, setTxSearch] = useState("");
  const [spotlightIndex, setSpotlightIndex] = useState(0);

  const totalStockUnits = useMemo(
    () => products.reduce((sum, p) => sum + getProductTotalStock(p), 0),
    [products],
  );

  const paidOrders = useMemo(
    () => orders.filter((o) => o.paymentStatus === "paid"),
    [orders],
  );

  const pendingOrders = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.paymentStatus === "awaiting_transfer" ||
          o.paymentStatus === "pending" ||
          o.paymentStatus === "pay_on_pickup" ||
          o.paymentStatus === "pay_on_delivery",
      ),
    [orders],
  );

  const totalRevenueKobo = useMemo(
    () =>
      orders
        .filter((o) => o.trackingStatus !== "cancelled")
        .reduce((sum, o) => sum + o.totalKobo, 0),
    [orders],
  );

  const filteredOrders = useMemo(() => {
    const q = txSearch.trim().toLowerCase();
    if (!q) return orders.slice(0, 6);
    return orders
      .filter(
        (o) =>
          o.orderCode.toLowerCase().includes(q) ||
          o.customer.fullName.toLowerCase().includes(q) ||
          o.items.some((item) => item.name.toLowerCase().includes(q)),
      )
      .slice(0, 6);
  }, [orders, txSearch]);

  const featuredProducts = useMemo(
    () => products.filter((p) => p.featured || p.isNewArrival),
    [products],
  );
  const spotlightList = featuredProducts.length > 0 ? featuredProducts : products;
  const currentSpotlight =
    spotlightList[spotlightIndex % Math.max(1, spotlightList.length)];

  // Compute SVG chart coordinates
  const activeSeries = CHART_SERIES[timeframe];
  const chartW = 520;
  const chartH = 150;
  const padX = 18;
  const padY = 18;
  const stepX =
    activeSeries.labels.length > 1
      ? (chartW - padX * 2) / (activeSeries.labels.length - 1)
      : 0;

  const salesPoints = activeSeries.sales.map((val, i) => ({
    x: padX + i * stepX,
    y: chartH - padY - (val / 100) * (chartH - padY * 2),
  }));
  const orderPoints = activeSeries.orders.map((val, i) => ({
    x: padX + i * stepX,
    y: chartH - padY - (val / 100) * (chartH - padY * 2),
  }));

  const hiIdx = Math.min(activeSeries.highlightIdx, salesPoints.length - 1);
  const hiPoint = salesPoints[hiIdx];

  return (
    <div className="space-y-6">
      {/* 4 KPI Cards (matching Saledash top row in warm-neutral palette) */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="flex items-center gap-3.5 rounded-2xl border border-[#ECE8E1] bg-[#F7F5F2]/80 p-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-[#111111] shadow-2xs">
            <Package className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs text-[#6E6A63]">Total products</p>
            <div className="mt-0.5 flex items-baseline gap-2">
              <span className="font-sans text-xl font-extrabold text-[#111111]">
                {products.length}
              </span>
              <span className="text-[11px] font-semibold text-emerald-700">
                5 categories
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-2xl border border-[#ECE8E1] bg-[#F7F5F2]/80 p-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-[#111111] shadow-2xs">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs text-[#6E6A63]">Paid orders</p>
            <div className="mt-0.5 flex items-baseline gap-2">
              <span className="font-sans text-xl font-extrabold text-[#111111]">
                {paidOrders.length}
              </span>
              <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-emerald-700">
                <ArrowUpRight className="h-3 w-3" />
                Verified
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-2xl border border-[#ECE8E1] bg-[#F7F5F2]/80 p-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-[#111111] shadow-2xs">
            <Clock className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs text-[#6E6A63]">Pending / Pickup</p>
            <div className="mt-0.5 flex items-baseline gap-2">
              <span className="font-sans text-xl font-extrabold text-[#111111]">
                {pendingOrders.length}
              </span>
              <span className="text-[11px] font-semibold text-amber-700">
                Actionable
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-2xl border border-[#ECE8E1] bg-[#F7F5F2]/80 p-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-[#111111] shadow-2xs">
            <Award className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs text-[#6E6A63]">Variant stock units</p>
            <div className="mt-0.5 flex items-baseline gap-2">
              <span className="font-sans text-xl font-extrabold text-[#111111]">
                {totalStockUnits}
              </span>
              <span className="text-[11px] font-semibold text-[#6E6A63]">
                Size × Color
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Sales Report Card (Left revenue + timeframe pills, Right SVG curve + dark tooltip) */}
      <div className="rounded-2xl border border-[#ECE8E1] bg-surface p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-sans text-base font-bold text-[#111111]">
              Your sales report
            </h2>
            <p className="mt-0.5 text-xs text-[#6E6A63]">
              Store revenue overview (preview &amp; local checkout orders)
            </p>
          </div>
          <span className="rounded-full border border-[#DED9D0] bg-[#F7F5F2] px-3.5 py-1.5 text-xs font-semibold text-[#111111]">
            Total Sales
          </span>
        </div>

        <div className="mt-5 grid gap-6 lg:grid-cols-12 lg:items-end">
          <div className="min-w-0 lg:col-span-4">
            <p className="font-sans text-3xl font-extrabold tracking-tight text-[#111111] sm:text-4xl">
              {formatNaira(totalRevenueKobo)}
            </p>
            <p className="mt-1.5 text-xs font-semibold text-emerald-700">
              {orders.length} total orders · Boutique &amp; Online
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-1.5">
              {(["1d", "7d", "30d", "12m"] as const).map((period) => {
                const active = timeframe === period;
                return (
                  <button
                    key={period}
                    type="button"
                    onClick={() => setTimeframe(period)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      active
                        ? "bg-[#111111] text-white"
                        : "text-[#6E6A63] hover:bg-[#F7F5F2] hover:text-[#111111]"
                    }`}
                  >
                    {period}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="relative min-w-0 lg:col-span-8">
            <div className="relative w-full overflow-x-auto">
              <svg
                viewBox={`0 0 ${chartW} ${chartH}`}
                className="h-44 w-full min-w-[360px]"
                role="img"
                aria-label="Sales trend chart"
              >
                {/* Vertical subtle grid lines */}
                {salesPoints.map((pt, i) => (
                  <line
                    key={activeSeries.labels[i]}
                    x1={pt.x}
                    y1={10}
                    x2={pt.x}
                    y2={chartH - 12}
                    stroke="#ECE8E1"
                    strokeDasharray="3 3"
                  />
                ))}

                {/* Secondary line (Orders volume) */}
                <path
                  d={buildSmoothPath(orderPoints)}
                  fill="none"
                  stroke="#C98A5B"
                  strokeWidth="2"
                />

                {/* Primary line (Sales revenue) */}
                <path
                  d={buildSmoothPath(salesPoints)}
                  fill="none"
                  stroke="#111111"
                  strokeWidth="2.5"
                />

                {/* Highlight point */}
                {hiPoint && (
                  <>
                    <circle
                      cx={hiPoint.x}
                      cy={hiPoint.y}
                      r="6"
                      fill="#111111"
                      fillOpacity="0.15"
                    />
                    <circle cx={hiPoint.x} cy={hiPoint.y} r="3.5" fill="#111111" />
                  </>
                )}
              </svg>

              {/* Floating Dark Tooltip Card matching reference */}
              <div className="pointer-events-none absolute top-3 right-8 hidden rounded-xl bg-[#161616] px-4 py-2.5 text-white shadow-lg sm:block">
                <p className="text-[11px] font-semibold text-white">
                  {activeSeries.labels[hiIdx]} Peak
                </p>
                <div className="mt-1 space-y-0.5 text-[11px] text-white/75">
                  <p>
                    <span className="font-bold text-white">
                      {orders.length}
                    </span>{" "}
                    Orders
                  </p>
                  <p>
                    <span className="font-bold text-[#A3E635]">
                      {totalStockUnits}
                    </span>{" "}
                    In-stock units
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-1 flex justify-between px-3 text-[11px] text-[#6E6A63]">
              {activeSeries.labels.map((label, idx) => (
                <span
                  key={label}
                  className={
                    idx === hiIdx ? "font-bold text-[#111111]" : undefined
                  }
                >
                  {label}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Row: Recent Orders Table + Top Product Spotlight Card */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Recent Orders */}
        <div className="min-w-0 rounded-2xl border border-[#ECE8E1] bg-surface p-6 lg:col-span-8">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <h2 className="font-sans text-base font-bold text-[#111111]">
              Recent orders
            </h2>

            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#6E6A63]" />
                <input
                  type="search"
                  value={txSearch}
                  onChange={(e) => setTxSearch(e.target.value)}
                  placeholder="Search order..."
                  className="h-9 w-44 rounded-lg border border-[#DED9D0] bg-[#F7F5F2] pr-3 pl-8 text-xs text-[#111111] placeholder:text-[#6E6A63] focus:border-[#111111] focus:bg-white focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={onGoToOrders}
                className="h-9 rounded-lg border border-[#DED9D0] px-3 text-xs font-semibold text-[#111111] transition hover:border-[#111111]"
              >
                View All
              </button>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[540px] text-left text-xs">
              <thead>
                <tr className="border-b border-[#ECE8E1] text-[#6E6A63]">
                  <th className="py-2.5 font-medium">Order ID</th>
                  <th className="py-2.5 font-medium">Customer / Item</th>
                  <th className="py-2.5 font-medium">Date</th>
                  <th className="py-2.5 font-medium">Total</th>
                  <th className="py-2.5 font-medium">Method</th>
                  <th className="py-2.5 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECE8E1]">
                {filteredOrders.map((order) => {
                  const badge = CHANNEL_BADGE[order.paymentMethod];
                  return (
                    <tr
                      key={order.id}
                      className="transition hover:bg-[#F7F5F2]/70"
                    >
                      <td className="py-3 font-mono font-semibold text-[#111111]">
                        {order.orderCode}
                      </td>
                      <td className="py-3">
                        <p className="font-semibold text-[#111111]">
                          {order.customer.fullName}
                        </p>
                        <p className="truncate text-[11px] text-[#6E6A63]">
                          {order.items[0]?.name}
                          {order.items.length > 1
                            ? ` +${order.items.length - 1} more`
                            : ""}
                        </p>
                      </td>
                      <td className="py-3 text-[#6E6A63]">
                        {formatTrackingDate(order.createdAt)}
                      </td>
                      <td className="py-3 font-semibold text-[#111111]">
                        {formatNaira(order.totalKobo)}
                      </td>
                      <td className="py-3">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badge.style}`}
                        >
                          {badge.label}
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        <button
                          type="button"
                          onClick={() => onManageOrder(order.id)}
                          className="font-semibold text-[#111111] underline-offset-4 hover:underline"
                        >
                          Track / Edit
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Spotlight Product Card (matching Congratulations! top product card) */}
        {currentSpotlight && (
          <div className="flex min-w-0 flex-col justify-between rounded-2xl border border-[#ECE8E1] bg-gradient-to-b from-[#F7F5F2] to-[#EFECE6] p-6 lg:col-span-4">
            <div>
              <p className="text-[11px] font-semibold tracking-[0.18em] text-[#6E6A63] uppercase">
                TOP CATALOG PICK
              </p>
              <h3 className="mt-1 font-sans text-lg font-extrabold text-[#111111]">
                Featured Boutique Style
              </h3>
              <p className="mt-1 text-xs text-[#5D5952]">
                {getProductTotalStock(currentSpotlight)} units across{" "}
                {currentSpotlight.variants.length} Size × Color variants
              </p>
            </div>

            <div className="relative my-5 flex items-center justify-center">
              <button
                type="button"
                onClick={() =>
                  setSpotlightIndex(
                    (i) =>
                      (i - 1 + spotlightList.length) % spotlightList.length,
                  )
                }
                aria-label="Previous featured product"
                className="z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#DED9D0] bg-white text-[#111111] shadow-xs transition hover:border-[#111111]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              <div className="mx-3 w-44 overflow-hidden rounded-xl border border-[#ECE8E1] bg-white p-2.5 shadow-sm">
                <div className="relative aspect-[4/5] w-full overflow-hidden rounded-lg bg-[#EFEDE8]">
                  <Image
                    src={
                      currentSpotlight.images[0]?.url ||
                      "/images/placeholder-product.svg"
                    }
                    alt={currentSpotlight.name}
                    fill
                    sizes="180px"
                    className="object-cover"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  setSpotlightIndex((i) => (i + 1) % spotlightList.length)
                }
                aria-label="Next featured product"
                className="z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#DED9D0] bg-white text-[#111111] shadow-xs transition hover:border-[#111111]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="text-center">
              <p className="text-sm font-bold text-[#111111]">
                {currentSpotlight.name}
              </p>
              <p className="mt-0.5 text-xs font-semibold text-[#6E6A63]">
                {formatNaira(currentSpotlight.priceKobo)}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
