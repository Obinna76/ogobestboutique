"use client";

import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Clock, Settings, Store, TrendingUp } from "lucide-react";
import { fetchSellerProducts } from "@/lib/sellers/client";
import { formatNaira } from "@/lib/utils/currency";
import { sellerOrderStatusLabel } from "@/lib/sellers/delivery-steps";
import type { Product, Seller } from "@/types/store";
import type { SellerOrderView } from "@/lib/sellers/seller-orders";
import { DashCard, DashEmpty, DashStat } from "@/components/ui/dashboard-cards";
import { ShopLinkShare } from "@/components/sellers/ShopLinkShare";

const LOW_STOCK = 2;
const DAYS = 7;

interface Props {
  seller: Seller;
  orders: SellerOrderView[];
  ordersLoaded: boolean;
  waitingCount: number;
  onOpenOrders: () => void;
  onOpenProducts: () => void;
}

/**
 * Seller home. Everything here is built from the seller's own orders and products only.
 * Buyer details (names, phones, addresses) are not shown.
 */
export function SellerOverview({ seller, orders, ordersLoaded, waitingCount, onOpenOrders, onOpenProducts }: Props) {
  const [products, setProducts] = useState<Product[] | null>(null);

  useEffect(() => {
    let active = true;
    fetchSellerProducts()
      .then((list) => active && setProducts(list))
      .catch(() => active && setProducts([]));
    return () => {
      active = false;
    };
  }, []);

  // An order is paid once OgoBest confirms payment (readyToPack); only those count as sales.
  const paid = useMemo(() => orders.filter((o) => o.readyToPack), [orders]);
  const salesKobo = useMemo(() => paid.reduce((sum, o) => sum + o.itemsSubtotalKobo, 0), [paid]);
  const earningsKobo = Math.round((salesKobo * (100 - seller.commissionPercent)) / 100);

  const topProducts = useMemo(() => {
    const byProduct = new Map<string, { name: string; imageUrl: string; quantity: number; kobo: number }>();
    for (const order of paid) {
      for (const item of order.items) {
        const entry = byProduct.get(item.productId) ?? { name: item.name, imageUrl: item.imageUrl, quantity: 0, kobo: 0 };
        entry.quantity += item.quantity;
        entry.kobo += item.unitPriceKobo * item.quantity;
        byProduct.set(item.productId, entry);
      }
    }
    return [...byProduct.values()].sort((a, b) => b.quantity - a.quantity).slice(0, 5);
  }, [paid]);

  const weekly = useMemo(() => {
    const days: { label: string; kobo: number }[] = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    for (let i = DAYS - 1; i >= 0; i -= 1) {
      const day = new Date(today);
      day.setDate(today.getDate() - i);
      days.push({ label: day.toLocaleDateString("en-NG", { weekday: "short" }), kobo: 0 });
    }
    for (const order of paid) {
      const created = new Date(order.createdAt);
      created.setHours(0, 0, 0, 0);
      const index = Math.round((created.getTime() - (today.getTime() - (DAYS - 1) * 86_400_000)) / 86_400_000);
      if (index >= 0 && index < DAYS) days[index].kobo += order.itemsSubtotalKobo;
    }
    return days;
  }, [paid]);

  const lowStock = useMemo(() => {
    if (!products) return [];
    return products.flatMap((p) =>
      p.variants
        .filter((v) => v.stock <= LOW_STOCK)
        .map((v) => ({ product: p.name, label: [v.size, v.color].filter(Boolean).join(" · "), stock: v.stock, sku: v.sku })),
    );
  }, [products]);

  const recent = orders.slice(0, 5);

  return (
    <div className="space-y-5">
      <header className="flex flex-col gap-4 rounded-3xl bg-[#111111] p-5 text-white sm:flex-row sm:items-end sm:justify-between sm:p-6">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold tracking-wider text-white/60 uppercase">Welcome back</p>
          <h2 className="mt-1 truncate font-sans text-2xl font-extrabold tracking-tight sm:text-3xl">{seller.businessName}</h2>
          <p className="mt-2 text-sm text-white/70">
            {waitingCount} to hand over · {paid.length} paid {paid.length === 1 ? "order" : "orders"}
          </p>
        </div>
        <Link
          href="/sell"
          className="inline-flex h-10 shrink-0 items-center gap-2 self-start rounded-full bg-white px-5 text-xs font-semibold text-[#111111] transition hover:bg-[#F4F1EC] sm:self-auto"
        >
          <Settings className="h-3.5 w-3.5" aria-hidden />
          Shop profile
        </Link>
      </header>

      {seller.status === "approved" && <ShopLinkShare />}

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <DashStat label="Total sales" value={formatNaira(salesKobo)} hint="Paid orders, your items" icon={TrendingUp} />
        <DashStat label="Earnings" value={formatNaira(earningsKobo)} hint={`After ${seller.commissionPercent}% commission`} icon={Store} />
        <DashStat
          label="To hand over"
          value={String(waitingCount)}
          hint="Items to pack and deliver"
          icon={Clock}
          onClick={onOpenOrders}
          highlight={waitingCount > 0}
        />
        <DashStat label="Paid orders" value={String(paid.length)} hint="Orders with your items" icon={ArrowRight} onClick={onOpenOrders} />
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <DashCard title="Sales this week" className="lg:col-span-2">
          <WeeklyChart days={weekly} />
        </DashCard>
        <DashCard title="Shop status">
          <dl className="divide-y divide-[#F0EDE7] text-sm">
            <Row label="Status" value={seller.status === "approved" ? "Approved" : seller.status} />
            <Row label="Commission" value={`${seller.commissionPercent}%`} />
            <Row label="State" value={seller.state || "Not set"} />
          </dl>
          <p className="mt-4 text-[11px] leading-relaxed text-[#6E6A63]">Payouts are paid by OgoBest after each sale is complete.</p>
        </DashCard>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <DashCard title="Best-selling products" className="lg:col-span-2" action={{ label: "Products", onClick: onOpenProducts }}>
          {topProducts.length === 0 ? (
            <DashEmpty text="No paid sales yet." />
          ) : (
            <ul className="divide-y divide-[#F0EDE7]">
              {topProducts.map((p) => (
                <li key={p.name} className="flex items-center gap-3 py-3">
                  <div className="relative h-12 w-10 shrink-0 overflow-hidden rounded-lg bg-[#EFEDE8]">
                    {p.imageUrl && <Image src={p.imageUrl} alt={p.name} fill sizes="40px" className="object-cover" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-[#111111]">{p.name}</p>
                    <p className="text-xs text-[#6E6A63]">{formatNaira(p.kobo)}</p>
                  </div>
                  <p className="shrink-0 rounded-full bg-[#F4F1EC] px-2.5 py-1 text-[11px] font-semibold text-[#111111]">{p.quantity} sold</p>
                </li>
              ))}
            </ul>
          )}
        </DashCard>

        <DashCard title="Stock alerts" action={{ label: "Products", onClick: onOpenProducts }}>
          {!products ? (
            <p className="text-sm text-[#6E6A63]">Loading…</p>
          ) : lowStock.length === 0 ? (
            <DashEmpty text={`Every variant has at least ${LOW_STOCK + 1} in stock.`} />
          ) : (
            <ul className="divide-y divide-[#F0EDE7]">
              {lowStock.slice(0, 6).map((v) => (
                <li key={v.sku} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="min-w-0 truncate text-sm text-[#111111]">
                    {v.product} <span className="text-xs text-[#6E6A63]">{v.label}</span>
                  </span>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${v.stock === 0 ? "bg-rose-100 text-rose-700" : "bg-amber-100 text-amber-800"}`}>
                    {v.stock === 0 ? "Out" : `${v.stock} left`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </DashCard>
      </div>

      <DashCard title="Recent orders" action={{ label: "All orders", onClick: onOpenOrders }}>
        {!ordersLoaded ? (
          <p className="text-sm text-[#6E6A63]">Loading orders…</p>
        ) : recent.length === 0 ? (
          <DashEmpty text="No orders with your products yet." />
        ) : (
          <ul className="divide-y divide-[#F0EDE7]">
            {recent.map((order) => (
              <li key={order.id}>
                <button
                  type="button"
                  onClick={onOpenOrders}
                  className="flex w-full flex-col gap-1.5 py-3 text-left hover:bg-[#FAF8F5] sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-2"
                >
                  <div className="min-w-0">
                    <p className="font-mono text-xs text-[#6E6A63]">{order.orderCode}</p>
                    <p className="truncate text-sm font-semibold text-[#111111]">
                      {order.items[0]?.name ?? "—"}
                      {order.items.length > 1 && <span className="font-normal text-[#6E6A63]"> +{order.items.length - 1} more</span>}
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-3 sm:justify-end">
                    <span className="text-sm font-semibold text-[#111111]">{formatNaira(order.itemsSubtotalKobo)}</span>
                    <span className="rounded-full bg-[#F4F1EC] px-2.5 py-1 text-[11px] font-semibold text-[#111111]">
                      {sellerOrderStatusLabel(order)}
                    </span>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </DashCard>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
      <dt className="text-[#6E6A63]">{label}</dt>
      <dd className="font-semibold text-[#111111]">{value}</dd>
    </div>
  );
}

function WeeklyChart({ days }: { days: { label: string; kobo: number }[] }) {
  const max = Math.max(1, ...days.map((d) => d.kobo));
  const width = 560;
  const height = 160;
  const step = width / Math.max(1, days.length - 1);
  const points = days.map((d, i) => `${i * step},${height - (d.kobo / max) * (height - 16) - 8}`);
  const line = points.join(" ");
  return (
    <div>
      <svg viewBox={`0 0 ${width} ${height}`} className="h-36 w-full sm:h-40" role="img" aria-label="Sales for the last 7 days">
        <defs>
          <linearGradient id="seller-sales-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#111111" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#111111" stopOpacity="0" />
          </linearGradient>
        </defs>
        <polygon points={`0,${height} ${line} ${width},${height}`} fill="url(#seller-sales-fill)" />
        <polyline points={line} fill="none" stroke="#111111" strokeWidth="2" strokeLinejoin="round" />
      </svg>
      <div className="mt-2 flex justify-between text-[11px] text-[#6E6A63]">
        {days.map((d, i) => (
          <span key={`${d.label}-${i}`}>{d.label}</span>
        ))}
      </div>
    </div>
  );
}
