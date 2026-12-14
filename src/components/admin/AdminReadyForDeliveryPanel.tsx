"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ChevronRight } from "lucide-react";
import type { CollectionCenterView, DeliveryTableView } from "@/lib/collection/centers";
import { countDeliveryByState } from "@/lib/collection/waiting";
import type { Order } from "@/types/store";

/** Lists every state with its packages in transit and out for delivery, counted by order. */
export function AdminReadyForDeliveryPanel({ orders }: { orders: Order[] }) {
  const [centers, setCenters] = useState<CollectionCenterView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    fetch("/api/collection-centers")
      .then((res) => res.json() as Promise<Partial<DeliveryTableView> & { error?: string }>)
      .then((data) => {
        if (!data.centers) throw new Error(data.error ?? "Could not load states.");
        setCenters(data.centers);
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load states."))
      .finally(() => setLoading(false));
  }, []);

  const deliveryByState = useMemo(() => countDeliveryByState(orders), [orders]);

  // States with the most active work come first: total of in transit + out for delivery, then name.
  const visible = useMemo(() => {
    const activeOf = (stateId: string) => {
      const c = deliveryByState.get(stateId);
      return (c?.waiting ?? 0) + (c?.inTransit ?? 0) + (c?.outForDelivery ?? 0);
    };
    return centers
      .filter((c) => c.stateName.toLowerCase().includes(query.trim().toLowerCase()))
      .sort((a, b) => activeOf(b.stateId) - activeOf(a.stateId) || a.stateName.localeCompare(b.stateName));
  }, [centers, query, deliveryByState]);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-sans text-base font-bold text-[#111111]">Ready for Delivery</h2>
        <p className="mt-1 text-xs text-[#6E6A63]">
          Packages collected from collection centres, sent to transport by delivery day. Open a state to manage its buckets.
        </p>
      </div>

      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search state"
        aria-label="Search state"
        className="h-10 w-full max-w-xs rounded-xl border border-[#DED9D0] bg-white px-3.5 text-sm text-[#111111] focus:border-[#111111] focus:outline-none"
      />

      {error && (
        <p role="alert" className="text-xs text-red-700">
          {error}
        </p>
      )}
      {loading && <p className="text-sm text-[#6E6A63]">Loading states…</p>}

      <div className="divide-y divide-[#ECE8E1] rounded-2xl border border-[#ECE8E1] bg-white">
        {visible.map((center) => {
          const inTransitCount = deliveryByState.get(center.stateId)?.inTransit ?? 0;
          const outCount = deliveryByState.get(center.stateId)?.outForDelivery ?? 0;
          const waitingCount = deliveryByState.get(center.stateId)?.waiting ?? 0;
          return (
            <Link
              key={center.stateId}
              href={`/admin/delivery/${center.stateId}`}
              className="flex items-center gap-3 px-4 py-3 transition hover:bg-[#F7F5F2]"
            >
              <span className="flex-1 text-sm font-semibold text-[#111111]">{center.stateName}</span>
              <span className="flex items-center gap-1">
                <span
                  aria-label={`${waitingCount} waiting for bucket`}
                  className="flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1.5 text-[10px] font-bold text-white"
                >
                  {waitingCount}
                </span>
                <span
                  aria-label={`${inTransitCount} in transit`}
                  className="flex h-5 min-w-5 items-center justify-center rounded-full bg-emerald-600 px-1.5 text-[10px] font-bold text-white"
                >
                  {inTransitCount}
                </span>
                <span
                  aria-label={`${outCount} out for delivery`}
                  className="flex h-5 min-w-5 items-center justify-center rounded-full bg-blue-600 px-1.5 text-[10px] font-bold text-white"
                >
                  {outCount}
                </span>
              </span>
              <ChevronRight className="h-4 w-4 text-[#6E6A63]" />
            </Link>
          );
        })}
        {!loading && visible.length === 0 && (
          <p className="px-4 py-6 text-center text-sm text-[#6E6A63]">No state matches your search.</p>
        )}
      </div>
    </div>
  );
}
