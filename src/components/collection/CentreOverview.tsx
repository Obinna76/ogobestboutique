"use client";

import { ArrowRight, Boxes, Clock, Truck, Users } from "lucide-react";
import type { AwaitingGoods, OutstandingOrder } from "@/lib/collection/awaiting";
import type { Seller } from "@/types/store";
import { Panel, StatCard } from "@/components/ui/DashboardKit";

export type CentreTab = "confirm" | "submit" | "bucket";

const OUTSTANDING_LABEL: Record<OutstandingOrder["status"], string> = {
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
    <div className="space-y-6">
      <div>
        <p className="text-sm text-[#6E6A63]">Collection centre</p>
        <h2 className="font-sans text-2xl font-extrabold tracking-tight text-[#111111]">{stateName} centre</h2>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="To confirm"
          value={String(awaiting.length)}
          hint="Goods brought in, waiting for your confirmation"
          icon={Boxes}
          onClick={() => onOpen("confirm")}
          highlight={awaiting.length > 0}
        />
        <StatCard
          label="Yet to submit"
          value={String(outstanding.length)}
          hint="Paid orders not yet brought in"
          icon={Clock}
          onClick={() => onOpen("submit")}
        />
        <StatCard
          label="Ready to hand over"
          value={String(readyForBucket)}
          hint="Packages for the bus company"
          icon={Truck}
          onClick={() => onOpen("bucket")}
        />
        <StatCard label="Sellers here" value={String(sellers.length)} hint="Sellers in this state" icon={Users} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel
          title="Waiting to confirm"
          className="lg:col-span-2"
          action={{ label: "Confirm goods", onClick: () => onOpen("confirm") }}
        >
          {awaiting.length === 0 ? (
            <p className="text-sm text-[#6E6A63]">Nothing waiting. New arrivals show here.</p>
          ) : (
            <ul className="divide-y divide-[#ECE8E1]">
              {awaiting.slice(0, LIST_LIMIT).map((g) => (
                <li key={`${g.orderId}:${g.sellerId}`} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#111111]">
                      {g.orderCode} <span className="font-normal text-[#6E6A63]">· {g.sellerName}</span>
                    </p>
                    <p className="truncate text-[11px] text-[#6E6A63]">{g.items.join(", ")}</p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[#6E6A63]" />
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Sellers in this state">
          {sellerRows.length === 0 ? (
            <p className="text-sm text-[#6E6A63]">No sellers in this state yet.</p>
          ) : (
            <ul className="space-y-2.5 text-sm">
              {sellerRows.slice(0, 8).map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3">
                  <span className="min-w-0 truncate">{s.name}</span>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                      s.waiting > 0 ? "bg-amber-100 text-amber-800" : "bg-[#F7F5F2] text-[#6E6A63]"
                    }`}
                  >
                    {s.waiting > 0 ? `${s.waiting} to confirm` : "None waiting"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Panel title="Still to be brought in" action={{ label: "See all", onClick: () => onOpen("submit") }}>
        {outstanding.length === 0 ? (
          <p className="text-sm text-[#6E6A63]">Every seller in this state has brought in their goods.</p>
        ) : (
          <ul className="divide-y divide-[#ECE8E1]">
            {outstanding.slice(0, LIST_LIMIT).map((o) => (
              <li key={`${o.orderId}:${o.sellerId}`} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[#111111]">
                    {o.orderCode} <span className="font-normal text-[#6E6A63]">· {o.sellerName}</span>
                  </p>
                  <p className="truncate text-[11px] text-[#6E6A63]">{o.items.join(", ")}</p>
                </div>
                <span className="shrink-0 rounded-full bg-[#F7F5F2] px-2.5 py-1 text-[11px] font-semibold text-[#111111]">
                  {OUTSTANDING_LABEL[o.status]}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
