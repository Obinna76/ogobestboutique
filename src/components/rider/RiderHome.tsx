"use client";

import { ArrowUpRight, CheckCircle2, Home, MapPin, Package, Truck, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

export interface ActiveDelivery {
  code: string;
  location: string;
  status: string;
  footer?: string;
  href: string;
}

export type RiderTab = "home" | "offers" | "deliveries" | "delivered";

interface Props {
  name: string;
  waiting: number;
  onTheWay: number;
  delivered: number;
  active: ActiveDelivery | null;
  tab: RiderTab;
  onTab: (tab: RiderTab) => void;
  /** The content of the selected tab, shown under the bar. */
  children?: ReactNode;
}

const LIME = "#D4F53C";

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

/**
 * Rider home: greeting, then a tab bar. The Home tab shows the delivery in progress and totals;
 * the other tabs show their own content (children) under the bar.
 */
export function RiderHome({ name, waiting, onTheWay, delivered, active, tab, onTab, children }: Props) {
  const firstName = name.trim().split(" ")[0] || "there";
  const initial = firstName.charAt(0).toUpperCase();

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="font-sans text-3xl font-extrabold leading-tight tracking-tight text-[#111111]">
            {greeting()},
            <br />
            {firstName}
          </h2>
          <p className="mt-1 text-sm text-[#6E6A63]">
            {waiting > 0 ? `${waiting} ${waiting === 1 ? "delivery" : "deliveries"} waiting for you` : "No deliveries waiting right now"}
          </p>
        </div>
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#111111] font-sans text-base font-bold text-white">
          {initial}
        </div>
      </div>

      {/* Tab bar */}
      <nav aria-label="Rider sections" className="flex items-center justify-between gap-2 rounded-[28px] bg-white p-2 shadow-sm ring-1 ring-[#ECE8E1]">
        <TabDot label="Home" icon={Home} selected={tab === "home"} onClick={() => onTab("home")} />
        <TabDot label="Offers" icon={Truck} selected={tab === "offers"} onClick={() => onTab("offers")} />
        <TabDot label="Deliveries" icon={Package} selected={tab === "deliveries"} onClick={() => onTab("deliveries")} />
        <TabDot label="Delivered" icon={CheckCircle2} selected={tab === "delivered"} onClick={() => onTab("delivered")} />
      </nav>

      {tab === "home" && (
        <>
          {/* Active delivery: dark map card, like the reference */}
          <div className="relative overflow-hidden rounded-[28px] bg-[#111111] p-5 text-white">
            <svg aria-hidden className="absolute inset-0 h-full w-full opacity-25" viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice">
              <defs>
                <pattern id="rider-grid" width="40" height="40" patternUnits="userSpaceOnUse">
                  <path d="M40 0H0V40" fill="none" stroke="#ffffff" strokeWidth="0.6" />
                </pattern>
              </defs>
              <rect width="400" height="240" fill="url(#rider-grid)" />
              <path d="M40 190 C 120 150, 150 90, 230 100 S 330 40, 370 60" fill="none" stroke={LIME} strokeWidth="3" strokeDasharray="6 8" />
            </svg>

            <div className="relative">
              {active ? (
                <>
                  <p className="text-[11px] font-semibold tracking-wider text-white/60 uppercase">Current delivery</p>
                  <div className="mt-2 flex items-center gap-3">
                    <span className="relative flex h-3 w-3">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#D4F53C] opacity-60" />
                      <span className="relative inline-flex h-3 w-3 rounded-full bg-[#D4F53C]" />
                    </span>
                    <p className="font-sans text-lg font-bold">{active.code}</p>
                  </div>
                  <p className="mt-3 flex items-center gap-2 text-sm text-white/80">
                    <MapPin className="h-4 w-4 shrink-0" style={{ color: LIME }} />
                    <span className="truncate">{active.location}</span>
                  </p>
                  <p className="mt-1 text-xs text-white/60">
                    {active.status}
                    {active.footer ? ` · ${active.footer}` : ""}
                  </p>
                  <Link
                    href={active.href}
                    className="mt-5 inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-xs font-semibold text-[#111111] hover:bg-[#F2F2F2]"
                  >
                    Open delivery <ArrowUpRight className="h-4 w-4" />
                  </Link>
                </>
              ) : (
                <>
                  <p className="text-[11px] font-semibold tracking-wider text-white/60 uppercase">Current delivery</p>
                  <p className="mt-2 font-sans text-lg font-bold">Nothing in progress</p>
                  <p className="mt-1 text-xs text-white/60">Accept a delivery under Offers and it will show here.</p>
                </>
              )}
            </div>
          </div>

          {/* Waiting deliveries: lime card, opens the Offers tab */}
          <button
            type="button"
            onClick={() => onTab("offers")}
            className="flex w-full items-center justify-between gap-4 rounded-[28px] px-5 py-4 text-left text-[#111111] transition hover:brightness-95"
            style={{ backgroundColor: LIME }}
          >
            <div>
              <p className="font-sans text-base font-bold">{waiting > 0 ? "Deliveries ready to accept" : "Waiting deliveries"}</p>
              <p className="text-xs text-[#111111]/70">{waiting > 0 ? `${waiting} open in your state` : "New offers appear here"}</p>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#111111] text-white">
              <ArrowUpRight className="h-4 w-4" />
            </span>
          </button>

          <div className="grid grid-cols-3 gap-3">
            <StatTile label="Waiting" value={waiting} />
            <StatTile label="On the way" value={onTheWay} />
            <StatTile label="Delivered" value={delivered} />
          </div>
        </>
      )}

      {tab !== "home" && children}
    </div>
  );
}

function StatTile({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-3xl bg-[#EFEDE8] p-4">
      <p className="font-sans text-2xl font-extrabold text-[#111111]">{value}</p>
      <p className="mt-1 text-[11px] font-semibold text-[#6E6A63]">{label}</p>
    </div>
  );
}

function TabDot({ label, icon: Icon, selected, onClick }: { label: string; icon: LucideIcon; selected: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={selected}
      title={label}
      className={`flex h-12 flex-1 items-center justify-center rounded-full transition ${selected ? "bg-[#111111] text-white" : "text-[#111111] hover:bg-[#F7F5F2]"}`}
    >
      <Icon className="h-5 w-5" />
    </button>
  );
}
