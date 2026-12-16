"use client";

import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Clock, Store, TrendingUp } from "lucide-react";
import { fetchSellerProducts } from "@/lib/sellers/client";
import { formatNaira } from "@/lib/utils/currency";
import { sellerOrderStatusLabel } from "@/lib/sellers/delivery-steps";
import type { Product, Seller } from "@/types/store";
import type { SellerOrderView } from "@/lib/sellers/seller-orders";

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
    <div className="space-y-6">
      <div>
        <p className="text-sm text-[#6E6A63]">Welcome back</p>
        <h2 className="font-sans text-2xl font-extrabold tracking-tight text-[#111111]">{seller.businessName}</h2>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total sales" value={formatNaira(salesKobo)} hint="Paid orders, your items" icon={TrendingUp} />
        <StatCard label="Earnings" value={formatNaira(earningsKobo)} hint={`After ${seller.commissionPercent}% commission`} icon={Store} />
        <StatCard
          label="Waiting for hand-over"
          value={String(waitingCount)}
          hint="Items to pack and deliver"
          icon={Clock}
          onClick={onOpenOrders}
          highlight={waitingCount > 0}
        />
        <StatCard label="Paid orders" value={String(paid.length)} hint="Orders with your items" icon={ArrowRight} onClick={onOpenOrders} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Sales this week" className="lg:col-span-2">
          <WeeklyChart days={weekly} />
        </Panel>
        <Panel title="Shop status">
          <dl className="space-y-3 text-sm">
            <Row label="Status" value={seller.status === "approved" ? "Approved" : seller.status} />
            <Row label="Commission" value={`${seller.commissionPercent}%`} />
            <Row label="State" value={seller.state || "Not set"} />
          </dl>
          <p className="mt-4 text-[11px] text-[#6E6A63]">Payouts are paid by OgoBest after each sale is complete.</p>
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Best-selling products" className="lg:col-span-2" action={{ label: "Products", onClick: onOpenProducts }}>
          {topProducts.length === 0 ? (
            <p className="text-sm text-[#6E6A63]">No paid sales yet.</p>
          ) : (
            <ul className="divide-y divide-[#ECE8E1]">
              {topProducts.map((p) => (
                <li key={p.name} className="flex items-center gap-3 py-3">
                  <div className="relative h-12 w-10 shrink-0 overflow-hidden rounded-lg bg-[#EFEDE8]">
                    {p.imageUrl && <Image src={p.imageUrl} alt={p.name} fill sizes="40px" className="object-cover" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-[#111111]">{p.name}</p>
                    <p className="text-[11px] text-[#6E6A63]">{formatNaira(p.kobo)}</p>
                  </div>
                  <p className="text-xs font-semibold text-[#111111]">{p.quantity} sold</p>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Stock alerts" action={{ label: "Products", onClick: onOpenProducts }}>
          {!products ? (
            <p className="text-sm text-[#6E6A63]">Loading…</p>
          ) : lowStock.length === 0 ? (
            <p className="text-sm text-[#6E6A63]">Every variant has at least {LOW_STOCK + 1} in stock.</p>
          ) : (
            <ul className="space-y-2.5 text-sm">
              {lowStock.slice(0, 6).map((v) => (
                <li key={v.sku} className="flex items-center justify-between gap-3">
                  <span className="min-w-0 truncate">
                    {v.product} <span className="text-[#6E6A63]">{v.label}</span>
                  </span>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${v.stock === 0 ? "bg-rose-100 text-rose-700" : "bg-amber-100 text-amber-800"}`}>
                    {v.stock === 0 ? "Out" : `${v.stock} left`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Panel title="Recent orders" action={{ label: "All orders", onClick: onOpenOrders }}>
        {!ordersLoaded ? (
          <p className="text-sm text-[#6E6A63]">Loading orders…</p>
        ) : recent.length === 0 ? (
          <p className="text-sm text-[#6E6A63]">No orders with your products yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-[11px] font-semibold tracking-wider text-[#6E6A63] uppercase">
                <tr>
                  <th className="py-2 font-semibold">Order</th>
                  <th className="py-2 font-semibold">Item</th>
                  <th className="py-2 font-semibold">Your share</th>
                  <th className="py-2 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECE8E1]">
                {recent.map((order) => (
                  <tr key={order.id} className="cursor-pointer hover:bg-[#F7F5F2]" onClick={onOpenOrders}>
                    <td className="py-3 font-mono text-xs">{order.orderCode}</td>
                    <td className="py-3">
                      {order.items[0]?.name ?? "—"}
                      {order.items.length > 1 && <span className="text-[#6E6A63]"> +{order.items.length - 1} more</span>}
                    </td>
                    <td className="py-3">{formatNaira(order.itemsSubtotalKobo)}</td>
                    <td className="py-3">
                      <span className="rounded-full bg-[#F7F5F2] px-2.5 py-1 text-[11px] font-semibold text-[#111111]">
                        {sellerOrderStatusLabel(order)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}

function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  onClick,
  highlight,
}: {
  label: string;
  value: string;
  hint: string;
  icon: React.ComponentType<{ className?: string }>;
  onClick?: () => void;
  highlight?: boolean;
}) {
  const body = (
    <>
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold text-[#6E6A63]">{label}</p>
        <Icon className="h-4 w-4 text-[#6E6A63]" />
      </div>
      <p className="mt-3 font-sans text-2xl font-extrabold tracking-tight text-[#111111]">{value}</p>
      <p className={`mt-1 text-[11px] ${highlight ? "font-semibold text-amber-700" : "text-[#6E6A63]"}`}>{hint}</p>
    </>
  );
  const cls = "rounded-3xl border border-[#ECE8E1] bg-[#FBFAF8] p-5 text-left shadow-[0_1px_0_rgba(0,0,0,0.02)]";
  return onClick ? (
    <button type="button" onClick={onClick} className={`${cls} transition hover:border-[#111111]`}>
      {body}
    </button>
  ) : (
    <div className={cls}>{body}</div>
  );
}

function Panel({
  title,
  children,
  className = "",
  action,
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
  action?: { label: string; onClick: () => void };
}) {
  return (
    <section className={`rounded-3xl border border-[#ECE8E1] bg-[#FBFAF8] p-5 sm:p-6 ${className}`}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3 className="font-sans text-base font-bold text-[#111111]">{title}</h3>
        {action && (
          <button type="button" onClick={action.onClick} className="text-xs font-semibold text-[#111111] hover:underline">
            {action.label} →
          </button>
        )}
      </div>
      {children}
    </section>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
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
      <svg viewBox={`0 0 ${width} ${height}`} className="h-40 w-full" role="img" aria-label="Sales for the last 7 days">
        <defs>
          <linearGradient id="seller-sales-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#111111" stopOpacity="0.18" />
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
