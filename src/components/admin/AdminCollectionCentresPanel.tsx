"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { getClientAuth } from "@/lib/firebase/client";
import { fetchAdminSellers } from "@/lib/sellers/client";
import type { CollectionCenterView, DeliveryTableView } from "@/lib/collection/centers";
import { FALLBACK_DEFAULTS, type DeliveryDefaults } from "@/lib/collection/fees";
import type { Order, Seller } from "@/types/store";

interface AwaitingGoods {
  orderId: string;
  orderCode: string;
  sellerId: string;
  sellerName: string;
  items: string[];
}

const naira = (kobo: number) => String(kobo / 100);

/** Admin sets the default delivery fees, optional per-state overrides, and confirms goods collected at each centre. */
export function AdminCollectionCentresPanel({ orders }: { orders: Order[] }) {
  const [centers, setCenters] = useState<CollectionCenterView[]>([]);
  const [defaults, setDefaults] = useState<DeliveryDefaults>(FALLBACK_DEFAULTS);
  const [defaultDrafts, setDefaultDrafts] = useState<{ same: string; other: string } | null>(null);
  const [sellers, setSellers] = useState<Seller[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [openStateId, setOpenStateId] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    Promise.all([
      fetch("/api/collection-centers").then((res) => res.json() as Promise<Partial<DeliveryTableView> & { error?: string }>),
      fetchAdminSellers(),
    ])
      .then(([data, sellerList]) => {
        if (!data.centers || !data.defaults) throw new Error(data.error ?? "Could not load delivery fees.");
        setCenters(data.centers);
        setDefaults(data.defaults);
        setSellers(sellerList);
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load delivery fees."))
      .finally(() => setLoading(false));
  }, []);

  const sellerById = useMemo(() => new Map(sellers.map((s) => [s.id, s])), [sellers]);

  // Goods the seller has brought to a centre and OgoBest has not yet confirmed, grouped by the seller's state.
  const awaitingByState = useMemo(() => {
    const byState = new Map<string, AwaitingGoods[]>();
    for (const order of orders) {
      for (const [sellerId, delivery] of Object.entries(order.sellerDeliveries ?? {})) {
        if (delivery.status !== "at_collection_centre") continue;
        const seller = sellerById.get(sellerId);
        if (!seller?.state) continue;
        const entry: AwaitingGoods = {
          orderId: order.id,
          orderCode: order.orderCode,
          sellerId,
          sellerName: seller.businessName,
          items: order.items
            .filter((i) => i.sellerId === sellerId)
            .map((i) => `${i.name} (${i.size}, ${i.color}) × ${i.quantity}`),
        };
        byState.set(seller.state, [...(byState.get(seller.state) ?? []), entry]);
      }
    }
    return byState;
  }, [orders, sellerById]);

  const visible = useMemo(
    () => centers.filter((c) => c.stateName.toLowerCase().includes(query.trim().toLowerCase())),
    [centers, query],
  );

  const sameDraft = defaultDrafts?.same ?? naira(defaults.sameStateKobo);
  const otherDraft = defaultDrafts?.other ?? naira(defaults.otherStateKobo);
  const defaultsChanged =
    defaultDrafts !== null &&
    (defaultDrafts.same !== naira(defaults.sameStateKobo) || defaultDrafts.other !== naira(defaults.otherStateKobo));

  async function saveDefaults() {
    const same = Number(sameDraft);
    const other = Number(otherDraft);
    if (!Number.isFinite(same) || !Number.isFinite(other) || same < 0 || other < 0) {
      setError("Enter valid default fees in naira.");
      return;
    }
    setBusyId("defaults");
    setError(null);
    try {
      await patch("/api/admin/delivery-defaults", { sameStateNaira: same, otherStateNaira: other });
      setDefaults({ sameStateKobo: Math.round(same * 100), otherStateKobo: Math.round(other * 100) });
      setDefaultDrafts(null);
      setSavedId("defaults");
      setTimeout(() => setSavedId((id) => (id === "defaults" ? null : id)), 1800);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the default fees.");
    } finally {
      setBusyId(null);
    }
  }

  async function saveOverride(center: CollectionCenterView) {
    const draft = drafts[center.stateId];
    // Blank clears the override, so the default applies to this state.
    const value = draft === undefined ? (center.deliveryFeeKobo == null ? null : naira(center.deliveryFeeKobo)) : draft;
    const parsed = value === null || value.trim() === "" ? null : Number(value);
    if (parsed !== null && (!Number.isFinite(parsed) || parsed < 0)) {
      setError("Enter a valid fee in naira, or leave it blank to use the default.");
      return;
    }
    setBusyId(center.stateId);
    setError(null);
    try {
      await patch(`/api/admin/collection-centers/${encodeURIComponent(center.stateId)}`, { deliveryFeeNaira: parsed });
      setCenters((prev) =>
        prev.map((c) =>
          c.stateId === center.stateId ? { ...c, deliveryFeeKobo: parsed === null ? null : Math.round(parsed * 100) } : c,
        ),
      );
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[center.stateId];
        return next;
      });
      setSavedId(center.stateId);
      setTimeout(() => setSavedId((id) => (id === center.stateId ? null : id)), 1800);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the fee.");
    } finally {
      setBusyId(null);
    }
  }

  async function confirmCollected(goods: AwaitingGoods) {
    setBusyId(`${goods.orderId}:${goods.sellerId}`);
    setError(null);
    try {
      await patch(`/api/admin/orders/${encodeURIComponent(goods.orderId)}/collection`, { sellerId: goods.sellerId });
      // The orders list updates in realtime, so the goods leave this list on their own.
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not confirm collection.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-sans text-base font-bold text-[#111111]">Delivery Fees &amp; Collection Centres</h2>
        <p className="mt-1 text-xs text-[#6E6A63]">
          Orders from a seller in the buyer&apos;s own state pay the same-state fee. Other orders pay the other-state fee,
          unless a state below has its own fee.
        </p>
      </div>

      <div className="rounded-2xl border border-[#ECE8E1] bg-white p-4">
        <p className="text-xs font-semibold text-[#111111]">Default fees</p>
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <label className="text-xs text-[#6E6A63]">
            Same state (₦)
            <input
              type="number"
              min={0}
              inputMode="numeric"
              value={sameDraft}
              onChange={(e) => setDefaultDrafts({ same: e.target.value, other: otherDraft })}
              className="mt-1 block h-9 w-32 rounded-lg border border-[#DED9D0] bg-[#F7F5F2] px-3 text-sm text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
            />
          </label>
          <label className="text-xs text-[#6E6A63]">
            Other states (₦)
            <input
              type="number"
              min={0}
              inputMode="numeric"
              value={otherDraft}
              onChange={(e) => setDefaultDrafts({ same: sameDraft, other: e.target.value })}
              className="mt-1 block h-9 w-32 rounded-lg border border-[#DED9D0] bg-[#F7F5F2] px-3 text-sm text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
            />
          </label>
          <button
            type="button"
            onClick={saveDefaults}
            disabled={!defaultsChanged || busyId === "defaults"}
            className="rounded-full bg-[#111111] px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-[#2A2A2A] disabled:opacity-40"
          >
            {busyId === "defaults" ? "Saving…" : savedId === "defaults" ? "Saved" : "Save defaults"}
          </button>
        </div>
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
          const current = center.deliveryFeeKobo == null ? "" : naira(center.deliveryFeeKobo);
          const value = drafts[center.stateId] ?? current;
          const changed = (drafts[center.stateId] ?? current) !== current;
          const awaiting = awaitingByState.get(center.stateId) ?? [];
          const isOpen = openStateId === center.stateId;
          return (
            <div key={center.stateId}>
              <div className="flex flex-wrap items-center gap-3 px-4 py-3">
                <button
                  type="button"
                  onClick={() => setOpenStateId(isOpen ? null : center.stateId)}
                  aria-expanded={isOpen}
                  className="flex min-w-0 flex-1 items-center gap-2 text-left"
                >
                  <span className="text-sm font-semibold text-[#111111]">{center.stateName}</span>
                  {awaiting.length > 0 && (
                    <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                      {awaiting.length} awaiting
                    </span>
                  )}
                  {isOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                </button>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-[#6E6A63]">Other-state fee ₦</span>
                  <input
                    type="number"
                    min={0}
                    inputMode="numeric"
                    value={value}
                    placeholder={naira(defaults.otherStateKobo)}
                    aria-label={`Other-state delivery fee for ${center.stateName} in naira, blank for default`}
                    onChange={(e) => setDrafts((prev) => ({ ...prev, [center.stateId]: e.target.value }))}
                    className="h-9 w-32 rounded-lg border border-[#DED9D0] bg-[#F7F5F2] px-3 text-sm text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => saveOverride(center)}
                    disabled={busyId === center.stateId || !changed}
                    className="rounded-full bg-[#111111] px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-[#2A2A2A] disabled:opacity-40"
                  >
                    {busyId === center.stateId ? "Saving…" : savedId === center.stateId ? "Saved" : "Save"}
                  </button>
                </div>
              </div>

              {isOpen && (
                <div className="space-y-2 bg-[#F7F5F2] px-4 py-3">
                  {awaiting.length === 0 && (
                    <p className="text-xs text-[#6E6A63]">No goods waiting at this collection centre.</p>
                  )}
                  {awaiting.map((goods) => (
                    <div
                      key={`${goods.orderId}:${goods.sellerId}`}
                      className="flex flex-wrap items-start gap-3 rounded-xl bg-white px-3.5 py-3"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-[#111111]">
                          {goods.sellerName} · <span className="font-mono">{goods.orderCode}</span>
                        </p>
                        <ul className="mt-1 space-y-0.5 text-[11px] text-[#4D4942]">
                          {goods.items.map((line) => (
                            <li key={line}>{line}</li>
                          ))}
                        </ul>
                      </div>
                      <button
                        type="button"
                        onClick={() => confirmCollected(goods)}
                        disabled={busyId === `${goods.orderId}:${goods.sellerId}`}
                        className="rounded-full bg-[#111111] px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-[#2A2A2A] disabled:opacity-60"
                      >
                        {busyId === `${goods.orderId}:${goods.sellerId}` ? "Confirming…" : "Collected"}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
        {!loading && visible.length === 0 && (
          <p className="px-4 py-6 text-center text-sm text-[#6E6A63]">No state matches your search.</p>
        )}
      </div>
    </div>
  );
}

async function patch(path: string, body: unknown): Promise<void> {
  const user = getClientAuth().currentUser;
  if (!user) throw new Error("Please log in first.");
  const token = await user.getIdToken();
  const response = await fetch(path, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  const data = (await response.json().catch(() => ({}))) as { error?: string };
  if (!response.ok) throw new Error(data.error ?? "Request failed.");
}
