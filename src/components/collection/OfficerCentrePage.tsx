"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useAccountStore } from "@/lib/store/account-store";
import { confirmOfficerCollected, fetchOfficerCentre } from "@/lib/officers/client";
import type { OfficerCentreData } from "@/lib/officers/centre-data";
import { buildAwaitingByState, buildOutstandingByState, type AwaitingGoods, type OutstandingOrder } from "@/lib/collection/awaiting";
import { isWaitingForBucket } from "@/lib/collection/schedule";
import { stateName } from "@/lib/constants/nigeria-states";
import { buildSellerWhatsAppUrl } from "@/lib/utils/whatsapp";
import { WhatsAppLink } from "@/components/ui/WhatsAppLink";
import { AdminCentreBucketPanel } from "@/components/admin/AdminCentreBucketPanel";
import { EmptyState, ErrorLine, NoticeLine, PartnerCard, Section } from "@/components/partner/ui";
import { CentreOverview } from "@/components/collection/CentreOverview";
import type { Order, Seller } from "@/types/store";

type Tab = "overview" | "confirm" | "submit" | "bucket";

const OUTSTANDING_LABEL: Record<OutstandingOrder["status"], string> = {
  awaiting_payment: "Waiting for payment",
  awaiting_packing: "Not packed yet",
  packed: "Packed, not yet brought in",
};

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

  const navItems: { key: Tab; label: string; badge?: number }[] = [
    { key: "overview", label: "Dashboard" },
    { key: "confirm", label: "Confirm goods", badge: awaiting.length },
    { key: "submit", label: "Yet to submit", badge: outstanding.length },
    { key: "bucket", label: "Bucket", badge: readyForBucket },
  ];

  return (
    <div className="space-y-6">
      <ErrorLine message={error} />
      <NoticeLine message={notice} />

      <div className="grid gap-8 lg:grid-cols-[200px_minmax(0,1fr)]">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <nav aria-label="Centre sections" className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
            {navItems.map((item) => {
              const active = tab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setTab(item.key)}
                  aria-current={active ? "page" : undefined}
                  className={`flex shrink-0 items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left text-sm font-semibold transition ${
                    active ? "bg-[#111111] text-white" : "text-[#111111] hover:bg-[#F7F5F2]"
                  }`}
                >
                  {item.label}
                  {item.badge !== undefined && item.badge > 0 && (
                    <span aria-label={`${item.badge} waiting`} className="rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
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
        <Section title="Goods brought in by sellers" count={awaiting.length}>
          {awaiting.length === 0 && <EmptyState text="No goods waiting for confirmation." />}
          {awaiting.map((g) => {
            const key = `${g.orderId}:${g.sellerId}`;
            return (
              <PartnerCard key={key} className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <p className="text-sm font-semibold">
                    {g.orderCode} <span className="font-normal text-[#6E6A63]">· {g.sellerName}</span>
                  </p>
                  <p className="text-xs text-[#4D4942]">{g.items.join(", ")}</p>
                  {g.sellerNote && <p className="rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs text-amber-900">Seller note: {g.sellerNote}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => confirm(g)}
                  disabled={busy !== null}
                  className="h-10 shrink-0 rounded-full bg-[#111111] px-5 text-xs font-semibold text-white hover:bg-[#2A2A2A] disabled:opacity-40"
                >
                  {busy === key ? "Confirming…" : "Confirm arrival"}
                </button>
              </PartnerCard>
            );
          })}
        </Section>
      )}

      {tab === "submit" && (
        <Section title="Orders still to be brought in" count={outstanding.length}>
          {outstanding.length === 0 && <EmptyState text="Every seller in your state has brought in their goods." />}
          {outstanding.map((o) => (
            <PartnerCard key={`${o.orderId}:${o.sellerId}`} className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold">
                  {o.orderCode} <span className="font-normal text-[#6E6A63]">· {o.sellerName}</span>
                </p>
                <p className="text-xs text-[#4D4942]">{o.items.join(", ")}</p>
                <p className="mt-1 text-[11px] font-semibold text-[#6E6A63]">{OUTSTANDING_LABEL[o.status]}</p>
              </div>
              <WhatsAppLink
                href={buildSellerWhatsAppUrl({ sellerWhatsApp: o.sellerWhatsApp ?? "", sellerName: o.sellerName, orderCode: o.orderCode })}
                label="Message seller"
              />
            </PartnerCard>
          ))}
        </Section>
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
