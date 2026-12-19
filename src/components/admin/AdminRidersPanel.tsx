"use client";

import { SelfieReview } from "@/components/admin/SelfieReview";
import { useEffect, useMemo, useState } from "react";
import { deleteRiderAdmin, fetchAdminRiders, setRiderStatusAdmin } from "@/lib/riders/client";
import type { Rider } from "@/types/store";

/** Admin: rider applications waiting for approval, and the riders already approved. */
export function AdminRidersPanel({ onChanged }: { onChanged?: (riders: Rider[]) => void }) {
  const [riders, setRiders] = useState<Rider[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function reload(): Promise<void> {
    try {
      const list = await fetchAdminRiders();
      setRiders(list);
      onChanged?.(list);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load riders.");
    } finally {
      setLoading(false);
    }
  }

  // Load once on mount. Reading the list is a network call, not a synchronous state change.
  useEffect(() => {
    let active = true;
    fetchAdminRiders()
      .then((list) => {
        if (!active) return;
        setRiders(list);
        onChanged?.(list);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : "Could not load riders.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
    // onChanged is only used to pass data up; the list loads once on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function decide(rider: Rider, status: "approved" | "rejected") {
    setBusy(rider.id);
    setError(null);
    try {
      await setRiderStatusAdmin(rider.id, status);
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update this rider.");
    } finally {
      setBusy(null);
    }
  }

  async function remove(rider: Rider) {
    if (!window.confirm(`Delete ${rider.name || "this rider"}? Their rider access is removed. This cannot be undone.`)) return;
    setBusy(rider.id);
    setError(null);
    try {
      await deleteRiderAdmin(rider.id);
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete this rider.");
    } finally {
      setBusy(null);
    }
  }

  const pending = useMemo(() => riders.filter((r) => r.status === "pending"), [riders]);
  const approved = useMemo(() => riders.filter((r) => (r.status ?? "approved") === "approved"), [riders]);
  const rejected = useMemo(() => riders.filter((r) => r.status === "rejected"), [riders]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-sans text-base font-bold text-[#111111]">Riders</h2>
        <p className="mt-1 text-xs text-[#6E6A63]">Approve applications from people who want to deliver orders. Only approved riders can be handed a bucket.</p>
      </div>
      {error && (
        <p role="alert" className="text-xs text-red-700">
          {error}
        </p>
      )}
      {loading && <p className="text-sm text-[#6E6A63]">Loading riders…</p>}

      <Group title={`Pending (${pending.length})`} empty="No applications waiting.">
        {pending.map((r) => (
          <RiderRow key={r.id} rider={r} onDelete={() => remove(r)} deleting={busy === r.id} disabled={busy !== null}>
            <button
              type="button"
              onClick={() => decide(r, "approved")}
              disabled={busy !== null}
              className="rounded-full bg-[#111111] px-3 py-1.5 text-[11px] font-semibold text-white disabled:opacity-40"
            >
              {busy === r.id ? "Saving…" : "Approve"}
            </button>
            <button
              type="button"
              onClick={() => decide(r, "rejected")}
              disabled={busy !== null}
              className="rounded-full border border-red-200 px-3 py-1.5 text-[11px] font-semibold text-red-700 disabled:opacity-40"
            >
              Reject
            </button>
          </RiderRow>
        ))}
      </Group>

      <Group title={`Approved (${approved.length})`} empty="No approved riders yet.">
        {approved.map((r) => (
          <RiderRow key={r.id} rider={r} onDelete={() => remove(r)} deleting={busy === r.id} disabled={busy !== null} />
        ))}
      </Group>

      {rejected.length > 0 && (
        <Group title={`Rejected (${rejected.length})`} empty="">
          {rejected.map((r) => (
            <RiderRow key={r.id} rider={r} onDelete={() => remove(r)} deleting={busy === r.id} disabled={busy !== null} />
          ))}
        </Group>
      )}
    </div>
  );
}

function Group({ title, empty, children }: { title: string; empty: string; children: React.ReactNode }) {
  const hasChildren = Array.isArray(children) ? children.length > 0 : !!children;
  return (
    <section className="space-y-2">
      <h3 className="text-xs font-semibold text-[#111111]">{title}</h3>
      <div className="divide-y divide-[#ECE8E1] rounded-2xl border border-[#ECE8E1] bg-white">
        {hasChildren ? children : empty && <p className="px-4 py-4 text-center text-xs text-[#6E6A63]">{empty}</p>}
      </div>
    </section>
  );
}

function RiderRow({
  rider,
  children,
  onDelete,
  deleting,
  disabled,
}: {
  rider: Rider;
  children?: React.ReactNode;
  onDelete: () => void;
  deleting: boolean;
  disabled: boolean;
}) {
  const [showSelfie, setShowSelfie] = useState(false);
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[#111111]">{rider.name || "Name not set yet"}</p>
          <p className="text-[11px] text-[#6E6A63]">
            {rider.whatsappNumber ?? rider.phone} · {rider.email}
            {rider.state ? ` · ${rider.state}` : ""}
            {rider.vehicleType ? ` · ${rider.vehicleType}` : ""}
            {rider.plateNumber ? ` · ${rider.plateNumber}` : ""}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowSelfie((v) => !v)}
            className="rounded-full border border-[#DED9D0] px-3 py-1.5 text-[11px] font-semibold text-[#111111] hover:border-[#111111]"
          >
            {showSelfie ? "Hide selfie" : "Selfie"}
          </button>
          {children}
          <button
            type="button"
            onClick={onDelete}
            disabled={disabled}
            className="rounded-full border border-red-200 px-3 py-1.5 text-[11px] font-semibold text-red-700 disabled:opacity-40"
          >
            {deleting ? "Deleting…" : "Delete"}
          </button>
        </div>
      </div>
      {showSelfie && (
        <div className="px-4 pb-4">
          <SelfieReview selfie={rider.selfie} />
        </div>
      )}
    </div>
  );
}
