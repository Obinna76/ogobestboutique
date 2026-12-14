"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { subscribeToAdminOrders } from "@/lib/data/admin-sync";
import { fetchAdminSellers } from "@/lib/sellers/client";
import type { CollectionCenterView, DeliveryTableView } from "@/lib/collection/centers";
import { postAdmin } from "@/lib/collection/admin-client";
import {
  WEEKDAY_NAMES,
  bucketKeyFor,
  isWaitingForBucket,
  lagosDateKey,
  outForDeliveryAt,
} from "@/lib/collection/schedule";
import type { Order, Seller } from "@/types/store";

type Tab = "buckets" | "out" | "done";
type PackageStatus = "waiting" | "handed" | "in_transit" | "out" | "delivered";

interface DeliveryPackage {
  orderId: string;
  orderCode: string;
  sellerId: string;
  sellerName: string;
  buyerName: string;
  status: PackageStatus;
  /** Bucket day for waiting or in-transit packages; otherwise the day of the latest step. */
  date: string;
  /** When the package went out for delivery. */
  outAt: string | null;
  /** When the admin marked the order delivered. */
  deliveredAt: string | null;
  /** Set once the receiver (buyer or admin) has completed the order. */
  completed: boolean;
  /** The rider a handed-over package is waiting for. */
  riderName?: string;
}

interface Bucket {
  date: string;
  packages: DeliveryPackage[];
}

/** One state's delivery page: buckets to send, packages out for delivery, and delivered or completed orders. */
export function AdminDeliveryStatePage({ stateId }: { stateId: string }) {
  const [center, setCenter] = useState<CollectionCenterView | null>(null);
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [sellers, setSellers] = useState<Seller[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("buckets");
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    fetch("/api/collection-centers")
      .then((res) => res.json() as Promise<Partial<DeliveryTableView> & { error?: string }>)
      .then((data) => {
        if (!data.centers) throw new Error(data.error ?? "Could not load this state.");
        setCenter(data.centers.find((c) => c.stateId === stateId) ?? null);
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load this state."))
      .finally(() => setLoading(false));
  }, [stateId]);

  useEffect(() => {
    fetchAdminSellers()
      .then(setSellers)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load sellers."));
  }, []);

  useEffect(() => {
    return subscribeToAdminOrders(
      (list) => {
        setOrders(list);
        setNow(new Date());
      },
      (err) => setError(err.message),
    );
  }, []);

  const packages: DeliveryPackage[] = useMemo(() => {
    if (!orders || !center || !sellers) return [];
    const names = new Map(sellers.map((s) => [s.id, s.businessName]));
    const list: DeliveryPackage[] = [];
    for (const order of orders) {
      if (order.deliveryState !== stateId) continue;
      const delivered = order.trackingStatus === "delivered" || !!order.completedAt;
      for (const sellerId of order.sellerIds ?? []) {
        const base = {
          orderId: order.id,
          orderCode: order.orderCode,
          sellerId,
          sellerName: names.get(sellerId) ?? order.sellerNames?.[sellerId] ?? "Seller",
          buyerName: order.customer.fullName,
        };
        const outAt = outForDeliveryAt(order, sellerId);
        const inTransitDate = order.dispatchedBuckets?.[sellerId];

        if (delivered) {
          // Only packages that actually travelled with this order's delivery.
          if (!outAt && !inTransitDate) continue;
          const deliveredAt = order.deliveredAt ?? order.completedAt ?? outAt ?? now.toISOString();
          list.push({
            ...base,
            status: "delivered",
            date: deliveredAt.slice(0, 10),
            outAt,
            deliveredAt,
            completed: !!order.completedAt,
          });
        } else if (outAt && order.trackingStatus === "out_for_delivery") {
          list.push({
            ...base,
            status: "out",
            date: (inTransitDate ?? outAt).slice(0, 10),
            outAt,
            deliveredAt: null,
            completed: false,
          });
        } else if (inTransitDate) {
          list.push({ ...base, status: "in_transit", date: inTransitDate, outAt: null, deliveredAt: null, completed: false });
        } else if (order.handovers?.[sellerId]) {
          const h = order.handovers[sellerId];
          list.push({ ...base, status: "handed", date: h.bucketDate, outAt: null, deliveredAt: null, completed: false, riderName: h.riderName });
        } else if (isWaitingForBucket(order, sellerId)) {
          const date = bucketKeyFor(order, sellerId, center.deliveryDays, now);
          if (date) list.push({ ...base, status: "waiting", date, outAt: null, deliveredAt: null, completed: false });
        }
      }
    }
    return list;
  }, [orders, sellers, center, stateId, now]);

  // Buckets hold only packages not yet in transit: the collective of all waybills for one delivery day.
  const buckets: Bucket[] = useMemo(() => {
    const map = new Map<string, DeliveryPackage[]>();
    for (const pkg of packages) {
      if (pkg.status === "waiting" || pkg.status === "handed") map.set(pkg.date, [...(map.get(pkg.date) ?? []), pkg]);
    }
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, pkgs]) => ({ date, packages: pkgs }));
  }, [packages]);

  // In transit: waiting for the Out for delivery button.
  const inTransitPackages = useMemo(
    () => packages.filter((p) => p.status === "in_transit").sort((a, b) => a.date.localeCompare(b.date)),
    [packages],
  );

  // Out for delivery: waiting for the Delivered button. Delivered ones follow with a pill.
  const deliveredTabPackages = useMemo(() => {
    const pending = packages.filter((p) => p.status === "out").sort((a, b) => (b.outAt ?? "").localeCompare(a.outAt ?? ""));
    const done = packages
      .filter((p) => p.status === "delivered")
      .sort((a, b) => (b.deliveredAt ?? "").localeCompare(a.deliveredAt ?? ""));
    return [...pending, ...done];
  }, [packages]);

  async function runPackageAction(pkg: DeliveryPackage, action: "out-for-delivery" | "delivered", key: string, done: string) {
    setBusyKey(key);
    setError(null);
    setNotice(null);
    try {
      if (action === "out-for-delivery") {
        await postAdmin("/api/admin/delivery-packages/out-for-delivery", { orderId: pkg.orderId, sellerId: pkg.sellerId });
      } else {
        await postAdmin(`/api/admin/delivery-packages/${action}`, { orderId: pkg.orderId });
      }
      setNotice(`${pkg.orderCode} ${done}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update this package.");
    } finally {
      setBusyKey(null);
    }
  }

  if (loading) return <p className="p-8 text-sm text-[#6E6A63]">Loading delivery…</p>;

  if (!center) {
    return (
      <div className="p-8">
        <p className="text-sm text-[#111111]">{error ?? "This state does not have a collection centre."}</p>
        <Link href="/admin?tab=ready_delivery" className="mt-4 inline-block text-xs font-semibold underline">
          Back to Ready for Delivery
        </Link>
      </div>
    );
  }

  const dayLabel = center.deliveryDays.map((d) => WEEKDAY_NAMES[d]).join(" & ") || "not set";
  const today = lagosDateKey(now);
  const tabs: { id: Tab; label: string; count: number }[] = [
    { id: "buckets", label: "Buckets", count: buckets.reduce((n, b) => n + b.packages.length, 0) },
    { id: "out", label: "Out for delivery", count: inTransitPackages.length },
    { id: "done", label: "Delivered", count: deliveredTabPackages.length },
  ];

  return (
    <main className="mx-auto max-w-3xl space-y-5 px-4 py-8 sm:px-6">
      <Link href="/admin?tab=ready_delivery" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#111111] hover:underline">
        <ArrowLeft className="h-3.5 w-3.5" /> All states
      </Link>

      <div>
        <h1 className="font-sans text-xl font-bold text-[#111111]">{center.stateName} delivery</h1>
        <p className="mt-1 text-xs text-[#6E6A63]">Delivery days from Lagos: {dayLabel}</p>
      </div>

      {error && (
        <p role="alert" className="text-xs text-red-700">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="text-xs text-emerald-700">
          {notice}
        </p>
      )}

      {center.deliveryDays.length !== 2 && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Set this state&apos;s two delivery days on its collection centre page before sending buckets.
        </p>
      )}

      <div role="tablist" className="flex flex-wrap gap-1.5">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
              tab === t.id ? "bg-[#111111] text-white" : "bg-[#F7F5F2] text-[#111111] hover:bg-[#ECE8E1]"
            }`}
          >
            {t.label} <span className="opacity-70">({t.count})</span>
          </button>
        ))}
      </div>

      {tab === "buckets" && (
        <div className="space-y-4">
          {buckets.length === 0 && (
            <p className="rounded-2xl border border-[#ECE8E1] bg-white px-4 py-8 text-center text-sm text-[#6E6A63]">
              No packages are waiting or in transit for {center.stateName}.
            </p>
          )}
          {buckets.map((bucket) => {
            const label = new Date(`${bucket.date}T12:00:00Z`).toLocaleDateString("en-GB", {
              weekday: "long",
              day: "numeric",
              month: "short",
              timeZone: "UTC",
            });
            return (
              <section key={bucket.date} className="rounded-2xl border border-[#ECE8E1] bg-white">
                <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ECE8E1] px-4 py-3">
                  <div>
                    <h2 className="text-sm font-bold text-[#111111]">
                      {label}
                      {bucket.date === today && <span className="ml-2 text-[11px] font-semibold text-emerald-700">Today</span>}
                    </h2>
                    <p className="text-[11px] text-[#6E6A63]">
                      {bucket.packages.length} package{bucket.packages.length === 1 ? "" : "s"}
                    </p>
                  </div>

                </header>
                <ul className="divide-y divide-[#ECE8E1]">
                  {bucket.packages.map((pkg) => (
                    <li key={`${pkg.orderId}:${pkg.sellerId}`} className="flex items-center gap-3 pr-4">
                      <Link
                        href={`/admin/delivery/${stateId}/${pkg.orderId}/${pkg.sellerId}`}
                        className="flex min-w-0 flex-1 items-center justify-between gap-3 px-4 py-3 text-sm font-semibold text-[#111111] transition hover:bg-[#F7F5F2]"
                      >
                        <span className="truncate">
                          {pkg.orderCode} • {pkg.sellerName} • {pkg.buyerName}
                        </span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-[#6E6A63]" />
                      </Link>
                      {pkg.status === "handed" && (
                        <span className="shrink-0 rounded-full bg-sky-50 px-3 py-1.5 text-[11px] font-semibold text-sky-700">
                          Awaiting pickup{pkg.riderName ? ` by ${pkg.riderName}` : ""}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}

      {tab === "out" && (
        <div className="divide-y divide-[#ECE8E1] rounded-2xl border border-[#ECE8E1] bg-white">
          {inTransitPackages.length === 0 && (
            <p className="px-4 py-8 text-center text-sm text-[#6E6A63]">No packages are in transit.</p>
          )}
          {inTransitPackages.map((pkg) => (
            <div key={`${pkg.orderId}:${pkg.sellerId}`} className="flex items-center gap-3 pr-4">
              <Link
                href={`/admin/delivery/${stateId}/${pkg.orderId}/${pkg.sellerId}`}
                className="flex min-w-0 flex-1 items-center gap-3 px-4 py-3 transition hover:bg-[#F7F5F2]"
              >
                <span className="flex-1 truncate text-sm font-semibold text-[#111111]">
                  {pkg.orderCode} • {pkg.sellerName} • {pkg.buyerName}
                </span>
                <ChevronRight className="h-4 w-4 text-[#6E6A63]" />
              </Link>
              <button
                type="button"
                onClick={() => runPackageAction(pkg, "out-for-delivery", `out:${pkg.orderId}:${pkg.sellerId}`, "is out for delivery")}
                disabled={busyKey !== null}
                className="shrink-0 rounded-full border border-[#111111] px-3 py-1.5 text-[11px] font-semibold text-[#111111] transition hover:bg-[#111111] hover:text-white disabled:opacity-40"
              >
                {busyKey === `out:${pkg.orderId}:${pkg.sellerId}` ? "Saving…" : "Out for delivery"}
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === "done" && (
        <div className="divide-y divide-[#ECE8E1] rounded-2xl border border-[#ECE8E1] bg-white">
          {deliveredTabPackages.length === 0 && (
            <p className="px-4 py-8 text-center text-sm text-[#6E6A63]">No packages are out for delivery or delivered yet.</p>
          )}
          {deliveredTabPackages.map((pkg) => (
            <div key={`${pkg.orderId}:${pkg.sellerId}`} className="flex items-center gap-3 pr-4">
              <Link
                href={`/admin/delivery/${stateId}/${pkg.orderId}/${pkg.sellerId}`}
                className="flex min-w-0 flex-1 items-center gap-3 px-4 py-3 transition hover:bg-[#F7F5F2]"
              >
                <span className="flex-1 truncate text-sm font-semibold text-[#111111]">
                  {pkg.orderCode} • {pkg.sellerName} • {pkg.buyerName}
                </span>
                <span className="shrink-0 text-[11px] text-[#6E6A63]">
                  {(pkg.status === "delivered" ? pkg.deliveredAt : pkg.outAt)
                    ? new Date((pkg.status === "delivered" ? pkg.deliveredAt : pkg.outAt) as string).toLocaleDateString("en-GB", {
                        day: "numeric",
                        month: "short",
                      })
                    : ""}
                </span>
                <ChevronRight className="h-4 w-4 text-[#6E6A63]" />
              </Link>
              {pkg.status === "delivered" ? (
                <span className="shrink-0 rounded-full bg-emerald-50 px-3 py-1.5 text-[11px] font-semibold text-emerald-700">
                  Delivered
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    runPackageAction(pkg, "delivered", `delivered:${pkg.orderId}:${pkg.sellerId}`, "is delivered. The buyer can now confirm receipt")
                  }
                  disabled={busyKey !== null}
                  className="shrink-0 rounded-full bg-emerald-600 px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-40"
                >
                  {busyKey === `delivered:${pkg.orderId}:${pkg.sellerId}` ? "Saving…" : "Delivered"}
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
