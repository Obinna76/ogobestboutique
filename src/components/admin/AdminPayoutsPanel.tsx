"use client";

import { useEffect, useMemo, useState } from "react";
import { fetchAdminPayouts, retryAdminPayout } from "@/lib/payouts/client";
import { PAYOUT_STATUS_LABEL, type Payout, type PayoutStatus } from "@/lib/payouts/types";

type Filter = "all" | "attention" | PayoutStatus;

const FILTERS: Array<{ id: Filter; label: string }> = [
  { id: "all", label: "All" },
  { id: "attention", label: "Needs attention" },
  { id: "held", label: "On hold" },
  { id: "no_bank", label: "Waiting for account" },
  { id: "failed", label: "Failed" },
  { id: "processing", label: "Processing" },
  { id: "paid", label: "Paid" },
];

const STATUS_CLASS: Record<PayoutStatus, string> = {
  queued: "bg-gray-100 text-gray-700",
  held: "bg-amber-100 text-amber-800",
  no_bank: "bg-amber-100 text-amber-800",
  processing: "bg-blue-100 text-blue-800",
  paid: "bg-emerald-100 text-emerald-800",
  failed: "bg-red-100 text-red-700",
};

function naira(kobo: number): string {
  return `₦${(kobo / 100).toLocaleString("en-NG", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

/** Admin: every automatic payout, with a retry for any that did not go out. */
export function AdminPayoutsPanel() {
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<Filter>("all");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Load once on mount. Reading the list is a network call, not a synchronous state change.
  useEffect(() => {
    let active = true;
    fetchAdminPayouts()
      .then((list) => {
        if (active) setPayouts(list);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : "Could not load payouts.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function reload(): Promise<void> {
    try {
      setPayouts(await fetchAdminPayouts());
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load payouts.");
    }
  }

  async function retry(payout: Payout) {
    setBusy(payout.id);
    setError(null);
    setNotice(null);
    try {
      await retryAdminPayout(payout.id);
      setNotice(`Sent again: ${payout.payeeName} (${payout.orderCode}).`);
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not retry this payout.");
    } finally {
      setBusy(null);
    }
  }

  const visible = useMemo(() => {
    if (filter === "all") return payouts;
    if (filter === "attention") return payouts.filter((p) => p.status === "held" || p.status === "failed" || p.status === "no_bank");
    return payouts.filter((p) => p.status === filter);
  }, [payouts, filter]);

  const totals = useMemo(() => {
    const paid = payouts.filter((p) => p.status === "paid").reduce((sum, p) => sum + p.amountKobo, 0);
    const waiting = payouts.filter((p) => p.status !== "paid").reduce((sum, p) => sum + p.amountKobo, 0);
    return { paid, waiting };
  }, [payouts]);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[#111111]">Payouts</h2>
        <p className="mt-1 text-sm text-gray-600">
          Paid automatically when a customer confirms receipt, or after the 3-day window. Held payouts of ₦300,000 or more
          need your release here.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-gray-200 bg-white p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Paid out</p>
          <p className="mt-1 text-2xl font-bold text-[#111111]">{naira(totals.paid)}</p>
        </div>
        <div className="rounded-2xl border border-gray-200 bg-white p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Not yet paid</p>
          <p className="mt-1 text-2xl font-bold text-[#111111]">{naira(totals.waiting)}</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setFilter(item.id)}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
              filter === item.id ? "bg-[#111111] text-white" : "bg-gray-100 text-gray-700 hover:bg-gray-200"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      {notice && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{notice}</p>}

      {loading ? (
        <p className="text-sm text-gray-500">Loading payouts...</p>
      ) : visible.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-gray-300 bg-white p-8 text-center text-sm text-gray-500">
          No payouts here yet.
        </p>
      ) : (
        <ul className="divide-y divide-gray-100 overflow-hidden rounded-2xl border border-gray-200 bg-white">
          {visible.map((payout) => {
            const canRetry = payout.status !== "paid" && payout.status !== "processing";
            return (
              <li key={payout.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 space-y-1">
                  <p className="font-semibold text-[#111111]">
                    {payout.payeeName}
                    <span className="ml-2 text-xs font-normal text-gray-500">
                      {payout.type === "seller" ? "Seller" : "Rider"} · Order {payout.orderCode}
                    </span>
                  </p>
                  <p className="text-sm text-gray-600">
                    {naira(payout.amountKobo)}
                    {payout.feeKobo > 0 && <span className="text-gray-400"> (after {naira(payout.feeKobo)} transfer fee)</span>}
                    {payout.attempts > 0 && <span className="text-gray-400"> · attempts {payout.attempts}</span>}
                  </p>
                  {payout.reason && <p className="text-xs text-gray-500">{payout.reason}</p>}
                </div>
                <div className="flex items-center gap-3">
                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_CLASS[payout.status]}`}>
                    {PAYOUT_STATUS_LABEL[payout.status]}
                  </span>
                  {canRetry && (
                    <button
                      type="button"
                      onClick={() => retry(payout)}
                      disabled={busy === payout.id}
                      className="rounded-lg bg-[#111111] px-3 py-1.5 text-xs font-semibold text-white hover:bg-black disabled:opacity-50"
                    >
                      {busy === payout.id ? "Sending..." : payout.status === "held" ? "Release & send" : "Retry"}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
