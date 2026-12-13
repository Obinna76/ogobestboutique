"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ChevronRight } from "lucide-react";
import { fetchAdminSellers } from "@/lib/sellers/client";
import type { CollectionCenterView, DeliveryTableView } from "@/lib/collection/centers";
import { FALLBACK_DEFAULTS, type DeliveryDefaults } from "@/lib/collection/fees";
import { buildAwaitingByState, buildOutstandingByState } from "@/lib/collection/awaiting";
import { koboToNairaInput, patchAdmin } from "@/lib/collection/admin-client";
import type { Order, Seller } from "@/types/store";

/** Lists every state's collection centre with its awaiting count, and sets the default delivery fees. */
export function AdminCollectionCentresPanel({ orders }: { orders: Order[] }) {
  const [centers, setCenters] = useState<CollectionCenterView[]>([]);
  const [defaults, setDefaults] = useState<DeliveryDefaults>(FALLBACK_DEFAULTS);
  const [defaultDrafts, setDefaultDrafts] = useState<{ same: string; other: string } | null>(null);
  const [sellers, setSellers] = useState<Seller[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savedDefaults, setSavedDefaults] = useState(false);
  const [busy, setBusy] = useState(false);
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

  const awaitingByState = useMemo(() => buildAwaitingByState(orders, sellers), [orders, sellers]);
  const outstandingByState = useMemo(() => buildOutstandingByState(orders, sellers), [orders, sellers]);

  const visible = useMemo(
    () => centers.filter((c) => c.stateName.toLowerCase().includes(query.trim().toLowerCase())),
    [centers, query],
  );

  const sameDraft = defaultDrafts?.same ?? koboToNairaInput(defaults.sameStateKobo);
  const otherDraft = defaultDrafts?.other ?? koboToNairaInput(defaults.otherStateKobo);
  const defaultsChanged =
    defaultDrafts !== null &&
    (defaultDrafts.same !== koboToNairaInput(defaults.sameStateKobo) ||
      defaultDrafts.other !== koboToNairaInput(defaults.otherStateKobo));

  async function saveDefaults() {
    const same = Number(sameDraft);
    const other = Number(otherDraft);
    if (!Number.isFinite(same) || !Number.isFinite(other) || same < 0 || other < 0) {
      setError("Enter valid default fees in naira.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await patchAdmin("/api/admin/delivery-defaults", { sameStateNaira: same, otherStateNaira: other });
      setDefaults({ sameStateKobo: Math.round(same * 100), otherStateKobo: Math.round(other * 100) });
      setDefaultDrafts(null);
      setSavedDefaults(true);
      setTimeout(() => setSavedDefaults(false), 1800);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the default fees.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-sans text-base font-bold text-[#111111]">Delivery Fees &amp; Collection Centres</h2>
        <p className="mt-1 text-xs text-[#6E6A63]">
          Orders from a seller in the buyer&apos;s own state pay the same-state fee. Other orders pay the other-state fee,
          unless a state has its own fee.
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
            disabled={!defaultsChanged || busy}
            className="rounded-full bg-[#111111] px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-[#2A2A2A] disabled:opacity-40"
          >
            {busy ? "Saving…" : savedDefaults ? "Saved" : "Save defaults"}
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
          const awaitingCount = awaitingByState.get(center.stateId)?.length ?? 0;
          const yetToSubmitCount = outstandingByState.get(center.stateId)?.length ?? 0;
          return (
            <Link
              key={center.stateId}
              href={`/admin/collection/${center.stateId}`}
              className="flex items-center gap-3 px-4 py-3 transition hover:bg-[#F7F5F2]"
            >
              <span className="flex-1 text-sm font-semibold text-[#111111]">{center.stateName}</span>
              <span className="flex flex-wrap items-center justify-end gap-1.5">
                <span
                  className={
                    awaitingCount > 0
                      ? "rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700"
                      : "rounded-full bg-[#F7F5F2] px-2.5 py-0.5 text-[11px] text-[#6E6A63]"
                  }
                >
                  {awaitingCount} awaiting
                </span>
                <span
                  className={
                    yetToSubmitCount > 0
                      ? "rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700"
                      : "rounded-full bg-[#F7F5F2] px-2.5 py-0.5 text-[11px] text-[#6E6A63]"
                  }
                >
                  {yetToSubmitCount} yet to submit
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
