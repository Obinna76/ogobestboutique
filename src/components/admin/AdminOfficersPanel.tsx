"use client";

import { SelfieReview } from "@/components/admin/SelfieReview";
import { useEffect, useMemo, useState } from "react";
import { deleteOfficerAdmin, fetchAdminOfficers, setOfficerStatusAdmin } from "@/lib/officers/client";
import { stateName } from "@/lib/constants/nigeria-states";
import type { CollectionOfficer } from "@/types/store";

/** Admin: collection officer applications waiting for approval, and the officers already approved. */
export function AdminOfficersPanel() {
  const [officers, setOfficers] = useState<CollectionOfficer[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function reload(): Promise<void> {
    try {
      setOfficers(await fetchAdminOfficers());
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load collection officers.");
    } finally {
      setLoading(false);
    }
  }

  // Load once on mount.
  useEffect(() => {
    let active = true;
    fetchAdminOfficers()
      .then((list) => {
        if (active) setOfficers(list);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : "Could not load collection officers.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function decide(officer: CollectionOfficer, status: "approved" | "rejected") {
    setBusy(officer.id);
    setError(null);
    try {
      await setOfficerStatusAdmin(officer.id, status);
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update this officer.");
    } finally {
      setBusy(null);
    }
  }

  async function remove(officer: CollectionOfficer) {
    if (!window.confirm(`Delete ${officer.name}? Their officer access is removed. This cannot be undone.`)) return;
    setBusy(officer.id);
    setError(null);
    try {
      await deleteOfficerAdmin(officer.id);
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete this officer.");
    } finally {
      setBusy(null);
    }
  }

  const pending = useMemo(() => officers.filter((o) => o.status === "pending"), [officers]);
  const approved = useMemo(() => officers.filter((o) => o.status === "approved"), [officers]);
  const rejected = useMemo(() => officers.filter((o) => o.status === "rejected"), [officers]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-sans text-base font-bold text-[#111111]">Collection officers</h2>
        <p className="mt-1 text-xs text-[#6E6A63]">
          Approve people to run one state&apos;s collection centre. An approved officer can only see and act on their own state.
        </p>
      </div>
      {error && (
        <p role="alert" className="text-xs text-red-700">
          {error}
        </p>
      )}
      {loading && <p className="text-sm text-[#6E6A63]">Loading collection officers…</p>}

      <Group title={`Pending (${pending.length})`} empty="No applications waiting.">
        {pending.map((o) => (
          <OfficerRow key={o.id} officer={o} onDelete={() => remove(o)} deleting={busy === o.id} disabled={busy !== null}>
            <button
              type="button"
              onClick={() => decide(o, "approved")}
              disabled={busy !== null}
              className="rounded-full bg-[#111111] px-3 py-1.5 text-[11px] font-semibold text-white disabled:opacity-40"
            >
              {busy === o.id ? "Saving…" : "Approve"}
            </button>
            <button
              type="button"
              onClick={() => decide(o, "rejected")}
              disabled={busy !== null}
              className="rounded-full border border-red-200 px-3 py-1.5 text-[11px] font-semibold text-red-700 disabled:opacity-40"
            >
              Reject
            </button>
          </OfficerRow>
        ))}
      </Group>

      <Group title={`Approved (${approved.length})`} empty="No approved collection officers yet.">
        {approved.map((o) => (
          <OfficerRow key={o.id} officer={o} onDelete={() => remove(o)} deleting={busy === o.id} disabled={busy !== null} />
        ))}
      </Group>

      {rejected.length > 0 && (
        <Group title={`Rejected (${rejected.length})`} empty="">
          {rejected.map((o) => (
            <OfficerRow key={o.id} officer={o} onDelete={() => remove(o)} deleting={busy === o.id} disabled={busy !== null} />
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

function OfficerRow({
  officer,
  children,
  onDelete,
  deleting,
  disabled,
}: {
  officer: CollectionOfficer;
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
          <p className="text-sm font-semibold text-[#111111]">{officer.name}</p>
          <p className="text-[11px] text-[#6E6A63]">
            {officer.whatsappNumber} · {officer.email} · Centre: {stateName(officer.state)}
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
          <SelfieReview selfie={officer.selfie} />
        </div>
      )}
    </div>
  );
}
