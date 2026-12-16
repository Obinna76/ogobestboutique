"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Boxes, Clock, Home, Truck } from "lucide-react";
import { useAccountStore } from "@/lib/store/account-store";
import { confirmOfficerCollected, fetchOfficerCentre } from "@/lib/officers/client";
import type { OfficerCentreData } from "@/lib/officers/centre-data";
import { buildAwaitingByState, buildOutstandingByState, type AwaitingGoods, type OutstandingOrder } from "@/lib/collection/awaiting";
import { isWaitingForBucket } from "@/lib/collection/schedule";
import { stateName } from "@/lib/constants/nigeria-states";
import { buildSellerWhatsAppUrl } from "@/lib/utils/whatsapp";
import { WhatsAppLink } from "@/components/ui/WhatsAppLink";
import { AdminCentreBucketPanel } from "@/components/admin/AdminCentreBucketPanel";
import { ErrorLine, NoticeLine, PartnerCard } from "@/components/partner/ui";
import { CentreOverview } from "@/components/collection/CentreOverview";
import { CentreCard, CentreEmpty, OUTSTANDING_LABEL } from "@/components/collection/centre-ui";
import type { Order, Seller } from "@/types/store";

type Tab = "overview" | "confirm" | "submit" | "bucket";

/**
 * One state's collection centre, for its officer: goods to confirm, what sellers still owe, and buckets to hand to the bus company.
 * Only this state's data is loaded; the server refuses anything else.
 */
export function OfficerCentrePage({ stateSlug }: { stateSlug: string }) {
  const status = useAccountStore((s) => s.status);
  const openAuth = useAccountStore((s) => s.openAuth);
  const [data, setData] = useState<OfficerCentreData | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("overview");

  const load = useCallback(async () => {
    try {
      setData(await fetchOfficerCentre());
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load your collection centre.");
    } finally {
      setLoaded(true);
    }
  }, []);

  // Load once signed in, then refresh every 30 seconds (officers have no live subscription).
  useEffect(() => {
    if (status !== "signed_in") return;
    let active = true;
    const refresh = () => {
      fetchOfficerCentre()
        .then((centre) => {
          if (!active) return;
          setData(centre);
          setError(null);
        })
        .catch((err: unknown) => {
          if (active) setError(err instanceof Error ? err.message : "Could not load your collection centre.");
        })
        .finally(() => {
          if (active) setLoaded(true);
        });
    };
    refresh();
    const id = setInterval(refresh, 30000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, [status]);

  const sellers = useMemo(() => (data?.sellers ?? []) as unknown as Seller[], [data]);
  const orders = useMemo(() => (data?.orders ?? []) as unknown as Order[], [data]);

  const awaiting: AwaitingGoods[] = useMemo(
    () => (data ? (buildAwaitingByState(orders, sellers).get(stateSlug) ?? []) : []),
    [data, orders, sellers, stateSlug],
  );
  const outstanding: OutstandingOrder[] = useMemo(
    () => (data ? (buildOutstandingByState(orders, sellers).get(stateSlug) ?? []) : []),
    [data, orders, sellers, stateSlug],
  );
  const readyForBucket = useMemo(() => {
    const centreSellers = new Set(sellers.map((s) => s.id));
    return orders.reduce(
      (sum, order) =>
        sum +
        (order.sameStateDelivery
          ? 0
          : (order.sellerIds ?? []).filter((id) => centreSellers.has(id) && isWaitingForBucket(order, id) && !order.handovers?.[id]).length),
      0,
    );
  }, [orders, sellers]);

  async function confirm(goods: AwaitingGoods) {
    const key = `${goods.orderId}:${goods.sellerId}`;
    setBusy(key);
    setError(null);
    setNotice(null);
    try {
      await confirmOfficerCollected(goods.orderId, goods.sellerId);
      setNotice(`${goods.orderCode} from ${goods.sellerName} is confirmed at the centre.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not confirm these goods.");
    } finally {
      setBusy(null);
    }
  }

  if (status === "signed_out") {
    return (
      <PartnerCard className="mx-auto max-w-md text-center">
        <p className="text-sm text-[#4D4942]">Sign in as the collection officer for {stateName(stateSlug)}.</p>
        <button type="button" onClick={() => openAuth()} className="mt-5 h-11 rounded-full bg-[#111111] px-6 text-xs font-semibold text-white">
          Sign in
        </button>
      </PartnerCard>
    );
  }

  if (!loaded) return <p className="p-8 text-center text-sm text-[#6E6A63]">Loading your collection centre…</p>;

  if (data && data.state !== stateSlug) {
    return (
      <PartnerCard className="mx-auto max-w-md space-y-3 text-center">
        <p className="font-sans text-base font-bold">This is not your centre</p>
        <p className="text-sm text-[#4D4942]">You are the collection officer for {stateName(data.state)}.</p>
        <Link href={`/business/collection/${data.state}`} className="inline-flex h-10 items-center rounded-full bg-[#111111] px-5 text-xs font-semibold text-white">
          Open my centre
        </Link>
      </PartnerCard>
    );
  }

  if (!data) {
    return (
      <div className="space-y-4">
        <ErrorLine message={error} />
        <Link href="/business/collection" className="text-xs font-semibold underline">Back to collection officer page</Link>
      </div>
    );
  }

  const navItems: { key: Tab; label: string; icon: typeof Home; badge?: number }[] = [
    { key: "overview", label: "Dashboard", icon: Home },
    { key: "confirm", label: "Confirm", icon: Boxes, badge: awaiting.length },
    { key: "submit", label: "To submit", icon: Clock, badge: outstanding.length },
    { key: "bucket", label: "Bus bucket", icon: Truck, badge: readyForBucket },
  ];

  return (
    <div className="space-y-5">
      <ErrorLine message={error} />
      <NoticeLine message={notice} />

      <div className="grid gap-6 lg:grid-cols-[200px_minmax(0,1fr)]">
        {/* Phones: four equal tabs. Desktop: a sidebar. */}
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <nav aria-label="Centre sections" className="grid grid-cols-4 gap-1 rounded-2xl border border-[#E7E3DB] bg-white p-1 lg:flex lg:flex-col lg:gap-1 lg:border-0 lg:bg-transparent lg:p-0">
            {navItems.map((item) => {
              const active = tab === item.key;
              const Icon = item.icon;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setTab(item.key)}
                  aria-current={active ? "page" : undefined}
                  className={`relative flex flex-col items-center justify-center gap-1 rounded-xl px-1 py-2.5 text-center transition lg:flex-row lg:justify-between lg:gap-3 lg:rounded-2xl lg:px-4 lg:py-3 lg:text-left ${
                    active ? "bg-[#111111] text-white" : "text-[#111111] hover:bg-[#F7F5F2]"
                  }`}
                >
                  <Icon className="h-4 w-4 lg:hidden" />
                  <span className="text-[11px] leading-tight font-semibold sm:text-xs lg:text-sm">{item.label}</span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span
                      aria-label={`${item.badge} waiting`}
                      className="absolute top-1 right-1 min-w-[18px] rounded-full bg-rose-600 px-1 text-[10px] leading-[18px] font-bold text-white lg:static lg:rounded-full"
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </aside>

        <div className="min-w-0">
          {tab === "overview" && (
            <CentreOverview
              stateName={data.stateName}
              sellers={sellers}
              awaiting={awaiting}
              outstanding={outstanding}
              readyForBucket={readyForBucket}
              onOpen={setTab}
            />
          )}

          {tab === "confirm" && (
            <CentreCard title="Goods brought in by sellers" count={awaiting.length}>
              {awaiting.length === 0 && <CentreEmpty text="No goods waiting for confirmation." />}
              <ul className="divide-y divide-[#F0EDE7]">
                {awaiting.map((g) => {
                  const key = `${g.orderId}:${g.sellerId}`;
                  return (
                    <li key={key} className="space-y-3 py-4 first:pt-0 last:pb-0">
                      <div className="min-w-0 space-y-1">
                        <p className="text-sm font-semibold text-[#111111]">{g.orderCode}</p>
                        <p className="text-xs text-[#6E6A63]">{g.sellerName}</p>
                        <p className="text-xs text-[#4D4942]">{g.items.join(", ")}</p>
                        {g.sellerNote && (
                          <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">Seller note: {g.sellerNote}</p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => confirm(g)}
                        disabled={busy !== null}
                        className="h-11 w-full rounded-full bg-[#111111] text-xs font-semibold text-white hover:bg-[#2A2A2A] disabled:opacity-40 sm:w-auto sm:px-6"
                      >
                        {busy === key ? "Confirming…" : "Confirm arrival"}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </CentreCard>
          )}

          {tab === "submit" && (
            <CentreCard title="Orders still to be brought in" count={outstanding.length}>
              {outstanding.length === 0 && <CentreEmpty text="Every seller in your state has brought in their goods." />}
              <ul className="divide-y divide-[#F0EDE7]">
                {outstanding.map((o) => (
                  <li key={`${o.orderId}:${o.sellerId}`} className="space-y-3 py-4 first:pt-0 last:pb-0">
                    <div className="min-w-0 space-y-1">
                      <p className="text-sm font-semibold text-[#111111]">{o.orderCode}</p>
                      <p className="text-xs text-[#6E6A63]">{o.sellerName}</p>
                      <p className="text-xs text-[#4D4942]">{o.items.join(", ")}</p>
                      <span className="inline-block rounded-full bg-[#F4F1EC] px-2.5 py-1 text-[11px] font-semibold text-[#111111]">
                        {OUTSTANDING_LABEL[o.status]}
                      </span>
                    </div>
                    <WhatsAppLink
                      href={buildSellerWhatsAppUrl({ sellerWhatsApp: o.sellerWhatsApp ?? "", sellerName: o.sellerName, orderCode: o.orderCode })}
                      label="Message seller"
                    />
                  </li>
                ))}
              </ul>
            </CentreCard>
          )}

          {tab === "bucket" && (
            <AdminCentreBucketPanel
              stateId={stateSlug}
              orders={orders}
              sellers={sellers}
              centers={data.centres}
              handoverPath="/api/officer/handover"
            />
          )}
        </div>
      </div>
    </div>
  );
}
