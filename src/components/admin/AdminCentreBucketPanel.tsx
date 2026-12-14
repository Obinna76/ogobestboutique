"use client";

import { useEffect, useMemo, useState } from "react";
import type { CollectionCenterView } from "@/lib/collection/centers";
import { bucketKeyFor, isWaitingForBucket, lagosDateKey } from "@/lib/collection/schedule";
import { getAdmin, postAdmin } from "@/lib/collection/admin-client";
import { stateName } from "@/lib/constants/nigeria-states";
import type { Order, Seller } from "@/types/store";

interface Rider {
  id: string;
  name: string;
  phone: string;
  status?: "pending" | "approved" | "rejected";
}

interface CentrePackage {
  orderId: string;
  orderCode: string;
  sellerId: string;
  sellerName: string;
  buyerName: string;
  items: string[];
  riderName?: string;
}

interface CentreBucket {
  key: string;
  destState: string;
  date: string;
  waiting: CentrePackage[];
  handed: CentrePackage[];
}

/** Collection centre: collected goods grouped by destination state and delivery day, handed to a rider with company and waybill. */
export function AdminCentreBucketPanel({
  stateId,
  orders,
  sellers,
  centers,
}: {
  stateId: string;
  orders: Order[];
  sellers: Seller[];
  centers: CollectionCenterView[];
}) {
  const [riders, setRiders] = useState<Rider[]>([]);
  const [drafts, setDrafts] = useState<Record<string, { company: string; riderId: string; waybill: string }>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getAdmin<{ riders: Rider[] }>("/api/admin/riders")
      .then((data) => {
        // Only approved riders can be handed a bucket.
        if (active) setRiders(data.riders.filter((r) => (r.status ?? "approved") === "approved"));
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : "Could not load riders.");
      });
    return () => {
      active = false;
    };
  }, []);

  const buckets = useMemo(() => {
    const now = new Date();
    const sellerIds = new Set(sellers.filter((s) => s.state === stateId).map((s) => s.id));
    const daysOf = new Map(centers.map((c) => [c.stateId, c.deliveryDays]));
    const map = new Map<string, CentreBucket>();

    for (const order of orders) {
      if (!order.deliveryState || order.sameStateDelivery) continue;
      for (const sellerId of order.sellerIds ?? []) {
        if (!sellerIds.has(sellerId)) continue;
        const handover = order.handovers?.[sellerId];
        const waiting = isWaitingForBucket(order, sellerId) && !handover;
        const handed = !!handover && !order.dispatchedBuckets?.[sellerId];
        if (!waiting && !handed) continue;

        const date = handover?.bucketDate ?? bucketKeyFor(order, sellerId, daysOf.get(order.deliveryState) ?? [], now);
        if (!date) continue;
        const key = `${order.deliveryState}|${date}`;
        const bucket = map.get(key) ?? { key, destState: order.deliveryState, date, waiting: [], handed: [] };
        const pkg: CentrePackage = {
          orderId: order.id,
          orderCode: order.orderCode,
          sellerId,
          sellerName: sellers.find((s) => s.id === sellerId)?.businessName ?? "Seller",
          buyerName: order.customer.fullName,
          items: order.items.filter((i) => i.sellerId === sellerId).map((i) => `${i.quantity} × ${i.name}`),
          riderName: handover?.riderName,
        };
        (waiting ? bucket.waiting : bucket.handed).push(pkg);
        map.set(key, bucket);
      }
    }
    return [...map.values()].sort((a, b) => a.date.localeCompare(b.date));
  }, [orders, sellers, centers, stateId]);

  function draftFor(key: string) {
    return drafts[key] ?? { company: "", riderId: "", waybill: "" };
  }

  function updateDraft(key: string, patch: Partial<{ company: string; riderId: string; waybill: string }>) {
    setDrafts((prev) => ({ ...prev, [key]: { ...draftFor(key), ...patch } }));
  }

  async function handToRider(bucket: CentreBucket) {
    const draft = draftFor(bucket.key);
    setBusy(bucket.key);
    setError(null);
    setNotice(null);
    try {
      const result = await postAdmin<{ handed: number }>("/api/admin/collection-buckets/handover", {
        originStateId: stateId,
        destState: bucket.destState,
        bucketDate: bucket.date,
        company: draft.company,
        riderId: draft.riderId,
        waybillNumber: draft.waybill,
      });
      setNotice(`${result.handed} package${result.handed === 1 ? "" : "s"} handed to the rider.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not hand the bucket to the rider.");
    } finally {
      setBusy(null);
    }
  }

  const today = lagosDateKey(new Date());

  return (
    <div className="space-y-4">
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
      {buckets.length === 0 && (
        <p className="rounded-2xl border border-[#ECE8E1] bg-white px-4 py-6 text-center text-sm text-[#6E6A63]">
          No collected goods are waiting in a bucket for this centre.
        </p>
      )}

      {buckets.map((bucket) => {
        const draft = draftFor(bucket.key);
        const ready = draft.company.trim() !== "" && draft.riderId !== "";
        const label = new Date(`${bucket.date}T12:00:00Z`).toLocaleDateString("en-GB", {
          weekday: "long",
          day: "numeric",
          month: "short",
          timeZone: "UTC",
        });
        return (
          <section key={bucket.key} className="space-y-3 rounded-2xl border border-[#ECE8E1] bg-white p-4">
            <header>
              <h2 className="text-sm font-bold text-[#111111]">
                To {stateName(bucket.destState)} · {label}
                {bucket.date === today && <span className="ml-2 text-[11px] font-semibold text-emerald-700">Today</span>}
              </h2>
              <p className="text-[11px] text-[#6E6A63]">
                {bucket.waiting.length + bucket.handed.length} package
                {bucket.waiting.length + bucket.handed.length === 1 ? "" : "s"}
              </p>
            </header>

            <ul className="divide-y divide-[#ECE8E1] text-xs">
              {[...bucket.waiting, ...bucket.handed].map((pkg) => (
                <li key={`${pkg.orderId}:${pkg.sellerId}`} className="flex items-center justify-between gap-3 py-2">
                  <span className="min-w-0 truncate font-semibold text-[#111111]">
                    {pkg.orderCode} • {pkg.sellerName} • {pkg.buyerName}
                  </span>
                  {pkg.riderName ? (
                    <span className="shrink-0 rounded-full bg-sky-50 px-2.5 py-1 text-[10px] font-semibold text-sky-700">
                      With {pkg.riderName}
                    </span>
                  ) : (
                    <span className="shrink-0 text-[10px] text-[#6E6A63]">Waiting</span>
                  )}
                </li>
              ))}
            </ul>

            {bucket.waiting.length > 0 && (
              <div className="grid gap-2 sm:grid-cols-3">
                <input
                  value={draft.company}
                  onChange={(e) => updateDraft(bucket.key, { company: e.target.value })}
                  placeholder="Transport company *"
                  aria-label="Transport company"
                  className="h-9 rounded-lg border border-[#DED9D0] bg-[#F7F5F2] px-3 text-xs text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
                />
                <select
                  value={draft.riderId}
                  onChange={(e) => updateDraft(bucket.key, { riderId: e.target.value })}
                  aria-label="Rider"
                  className="h-9 rounded-lg border border-[#DED9D0] bg-[#F7F5F2] px-3 text-xs text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
                >
                  <option value="">Choose rider *</option>
                  {riders.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} · {r.phone}
                    </option>
                  ))}
                </select>
                <input
                  value={draft.waybill}
                  onChange={(e) => updateDraft(bucket.key, { waybill: e.target.value })}
                  placeholder="Waybill number (optional)"
                  aria-label="Waybill number"
                  className="h-9 rounded-lg border border-[#DED9D0] bg-[#F7F5F2] px-3 text-xs text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => handToRider(bucket)}
                  disabled={!ready || busy !== null}
                  className="h-9 rounded-full bg-[#111111] px-4 text-xs font-semibold text-white transition hover:bg-[#333333] disabled:opacity-40 sm:col-span-3"
                >
                  {busy === bucket.key ? "Handing over…" : "Hand to rider"}
                </button>
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
