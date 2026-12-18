"use client";

import { useEffect, useState } from "react";
import { PartnerCard } from "@/components/partner/ui";
import { fetchMyPayouts } from "@/lib/payouts/client";
import { PAYOUT_STATUS_LABEL, type Payout, type PayoutStatus } from "@/lib/payouts/types";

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

/** Seller or rider: the automatic payouts for their orders. */
export function PayoutHistory() {
  const [payouts, setPayouts] = useState<Payout[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Load once on mount. Reading the list is a network call, not a synchronous state change.
  useEffect(() => {
    let active = true;
    fetchMyPayouts()
      .then((list) => {
        if (active) setPayouts(list);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : "Could not load payouts.");
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <PartnerCard className="space-y-4 sm:p-6">
      <div>
        <h2 className="font-sans text-base font-bold text-[#111111]">Payouts</h2>
        <p className="mt-1 text-sm text-gray-600">Paid to your payout account once the customer confirms receipt.</p>
      </div>

      {error && <p className="text-sm text-red-700">{error}</p>}
      {!error && payouts === null && <p className="text-sm text-gray-500">Loading...</p>}
      {payouts && payouts.length === 0 && <p className="text-sm text-gray-500">No payouts yet.</p>}

      {payouts && payouts.length > 0 && (
        <ul className="divide-y divide-gray-100">
          {payouts.map((payout) => (
            <li key={payout.id} className="flex items-start justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#111111]">
                  {naira(payout.amountKobo)} <span className="font-normal text-gray-500">· Order {payout.orderCode}</span>
                </p>
                {payout.reason && <p className="mt-0.5 text-xs text-gray-500">{payout.reason}</p>}
              </div>
              <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_CLASS[payout.status]}`}>
                {PAYOUT_STATUS_LABEL[payout.status]}
              </span>
            </li>
          ))}
        </ul>
      )}
    </PartnerCard>
  );
}
