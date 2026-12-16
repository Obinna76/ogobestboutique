"use client";

import { Boxes, ChevronRight, Clock, Truck, Users } from "lucide-react";
import type { AwaitingGoods, OutstandingOrder } from "@/lib/collection/awaiting";
import type { Seller } from "@/types/store";
import { DashCard, DashEmpty, DashStat } from "@/components/ui/dashboard-cards";

export type CentreTab = "confirm" | "submit" | "bucket";

export const OUTSTANDING_LABEL: Record<OutstandingOrder["status"], string> = {
  awaiting_payment: "Waiting for payment",
  awaiting_packing: "Not packed yet",
  packed: "Packed, not yet brought in",
};

const LIST_LIMIT = 5;

interface Props {
  stateName: string;
  sellers: Seller[];
  awaiting: AwaitingGoods[];
  outstanding: OutstandingOrder[];
  readyForBucket: number;
  onOpen: (tab: CentreTab) => void;
}

/**
 * Collection centre home for one state. Built from the centre's own sellers and orders only.
 * Buyer details are not shown; seller notes stay with the centre.
 */
export function CentreOverview({ stateName, sellers, awaiting, outstanding, readyForBucket, onOpen }: Props) {
  // How many goods each seller has waiting to be confirmed here.
  const waitingBySeller = new Map<string, number>();
  for (const g of awaiting) waitingBySeller.set(g.sellerId, (waitingBySeller.get(g.sellerId) ?? 0) + 1);
  const sellerRows = sellers
    .map((s) => ({ id: s.id, name: s.businessName, waiting: waitingBySeller.get(s.id) ?? 0 }))
    .sort((a, b) => b.waiting - a.waiting || a.name.localeCompare(b.name));

  return (
    <div className="space-y-5">
      <header className="rounded-3xl bg-[#111111] p-5 text-white sm:p-6">
        <p className="text-[11px] font-semibold tracking-wider text-white/60 uppercase">Collection centre</p>
        <h2 className="mt-1 font-sans text-2xl font-extrabold tracking-tight sm:text-3xl">{stateName} centre</h2>
        <p className="mt-2 text-sm text-white/70">
          {awaiting.length} to confirm · {outstanding.length} yet to submit · {readyForBucket} ready for the bus
        </p>
      </header>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <DashStat
          label="To confirm"
          value={String(awaiting.length)}
          hint="Brought in, waiting for you"
          icon={Boxes}
          onClick={() => onOpen("confirm")}
          highlight={awaiting.length > 0}
        />
        <DashStat label="Yet to submit" value={String(outstanding.length)} hint="Paid, not brought in" icon={Clock} onClick={() => onOpen("submit")} />
        <DashStat label="Ready for bus" value={String(readyForBucket)} hint="Packages to hand over" icon={Truck} onClick={() => onOpen("bucket")} />
        <DashStat label="Sellers" value={String(sellers.length)} hint="Sellers in this state" icon={Users} />
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <DashCard
          title="Waiting to confirm"
          count={awaiting.length}
          action={{ label: "Confirm goods", onClick: () => onOpen("confirm") }}
          className="lg:col-span-2"
        >
          {awaiting.length === 0 ? (
            <DashEmpty text="Nothing waiting. New arrivals show here." />
          ) : (
            <ul className="divide-y divide-[#F0EDE7]">
              {awaiting.slice(0, LIST_LIMIT).map((g) => (
                <li key={`${g.orderId}:${g.sellerId}`} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#111111]">{g.orderCode}</p>
                    <p className="truncate text-xs text-[#6E6A63]">
                      {g.sellerName} · {g.items.join(", ")}
                    </p>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-[#6E6A63]" />
                </li>
              ))}
            </ul>
          )}
        </DashCard>

        <DashCard title="Sellers" count={sellerRows.length}>
          {sellerRows.length === 0 ? (
            <DashEmpty text="No sellers in this state yet." />
          ) : (
            <ul className="divide-y divide-[#F0EDE7]">
              {sellerRows.slice(0, 8).map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="min-w-0 truncate text-sm text-[#111111]">{s.name}</span>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                      s.waiting > 0 ? "bg-amber-100 text-amber-800" : "bg-[#F4F1EC] text-[#6E6A63]"
                    }`}
                  >
                    {s.waiting > 0 ? `${s.waiting} to confirm` : "None waiting"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </DashCard>
      </div>

      <DashCard title="Still to be brought in" count={outstanding.length} action={{ label: "See all", onClick: () => onOpen("submit") }}>
        {outstanding.length === 0 ? (
          <DashEmpty text="Every seller in this state has brought in their goods." />
        ) : (
          <ul className="divide-y divide-[#F0EDE7]">
            {outstanding.slice(0, LIST_LIMIT).map((o) => (
              <li key={`${o.orderId}:${o.sellerId}`} className="flex flex-col gap-1.5 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[#111111]">{o.orderCode}</p>
                  <p className="truncate text-xs text-[#6E6A63]">
                    {o.sellerName} · {o.items.join(", ")}
                  </p>
                </div>
                <span className="w-fit shrink-0 rounded-full bg-[#F4F1EC] px-2.5 py-1 text-[11px] font-semibold text-[#111111]">
                  {OUTSTANDING_LABEL[o.status]}
                </span>
              </li>
            ))}
          </ul>
        )}
      </DashCard>
    </div>
  );
}
