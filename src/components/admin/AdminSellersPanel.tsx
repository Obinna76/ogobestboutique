"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { deleteSellerAdmin, fetchAdminSellers, setAdminSellerStatus } from "@/lib/sellers/client";
import type { Product, Seller, SellerStatus } from "@/types/store";

const STATUS_STYLE: Record<SellerStatus, string> = {
  pending: "border-amber-200 bg-amber-50 text-amber-700",
  approved: "border-emerald-200 bg-emerald-50 text-emerald-700",
  rejected: "border-red-200 bg-red-50 text-red-700",
  suspended: "border-[#DED9D0] bg-[#F7F5F2] text-[#6E6A63]",
};

const FILTERS: Array<SellerStatus | "all"> = ["all", "approved", "rejected", "suspended", "pending"];

export function AdminSellersPanel({ products = [] }: { products?: Product[] }) {
  const [sellers, setSellers] = useState<Seller[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<SellerStatus | "all">("all");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    fetchAdminSellers()
      .then(setSellers)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load sellers."))
      .finally(() => setLoading(false));
  }, []);

  const visible = useMemo(
    () => (filter === "all" ? sellers : sellers.filter((s) => s.status === filter)),
    [sellers, filter],
  );

  const productCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const product of products) {
      if (!product.sellerId) continue;
      counts.set(product.sellerId, (counts.get(product.sellerId) ?? 0) + 1);
    }
    return counts;
  }, [products]);

  function toggleExpanded(id: string) {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function changeStatus(seller: Seller, status: SellerStatus) {
    setBusyId(seller.id);
    setError(null);
    try {
      const updated = await setAdminSellerStatus(seller.id, status);
      setSellers((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update this seller.");
    } finally {
      setBusyId(null);
    }
  }

  async function removeSeller(seller: Seller) {
    if (!window.confirm(`Delete ${seller.businessName} and all their products? This cannot be undone.`)) return;
    setBusyId(seller.id);
    setError(null);
    try {
      await deleteSellerAdmin(seller.id);
      setSellers((prev) => prev.filter((s) => s.id !== seller.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete this seller.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      <style>{`@keyframes seller-details-in{from{opacity:0;transform:translateY(-4px)}to{opacity:1;transform:none}}`}</style>

      <div className="flex flex-wrap items-center gap-1.5">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize transition ${
              filter === f ? "bg-[#111111] text-white" : "bg-[#F7F5F2] text-[#111111] hover:bg-[#ECE8E1]"
            }`}
          >
            {f} ({f === "all" ? sellers.length : sellers.filter((s) => s.status === f).length})
          </button>
        ))}
      </div>

      {error && (
        <p role="alert" className="text-xs text-red-700">
          {error}
        </p>
      )}
      {loading && <p className="text-sm text-[#6E6A63]">Loading sellers…</p>}
      {!loading && visible.length === 0 && (
        <p className="rounded-2xl border border-dashed border-[#DED9D0] p-6 text-center text-sm text-[#6E6A63]">
          No sellers here yet.
        </p>
      )}

      <div className="space-y-3">
        {visible.map((seller) => {
          const expanded = expandedIds.has(seller.id);
          const productCount = productCounts.get(seller.id) ?? 0;
          const detailsId = `seller-details-${seller.id}`;

          return (
            <div key={seller.id} className="rounded-2xl border border-[#ECE8E1] bg-surface p-4">
              <div className="flex items-center gap-4">
                <div className="relative h-14 w-20 shrink-0 overflow-hidden rounded-lg bg-[#EFEDE8]">
                  <Image
                    src={seller.shopFrontImage.url}
                    alt={seller.shopFrontImage.alt}
                    fill
                    sizes="80px"
                    className="object-cover"
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-sm font-bold text-[#111111]">{seller.businessName}</p>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${STATUS_STYLE[seller.status]}`}
                    >
                      {seller.status}
                    </span>
                  </div>
                  <p className="truncate text-xs text-[#4D4942]">{seller.email}</p>
                  <p className="truncate text-xs text-[#4D4942]">{seller.businessAddress}</p>
                  <p className="text-xs text-[#6E6A63]">
                    {productCount} {productCount === 1 ? "product" : "products"}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => toggleExpanded(seller.id)}
                  aria-expanded={expanded}
                  aria-controls={detailsId}
                  aria-label={expanded ? `Hide details for ${seller.businessName}` : `Show details for ${seller.businessName}`}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#DED9D0] text-xs text-[#111111] transition hover:border-[#111111]"
                >
                  {expanded ? "▲" : "▼"}
                </button>
              </div>

              {expanded && (
                <div
                  id={detailsId}
                  className="mt-4 space-y-2 border-t border-[#ECE8E1] pt-4"
                  style={{ animation: "seller-details-in 200ms ease-out" }}
                >
                  <p className="text-xs text-[#4D4942]">
                    <span className="font-semibold text-[#111111]">Bank:</span> {seller.bank.bankName} ·{" "}
                    {seller.bank.accountNumber} · <span className="font-semibold">{seller.bank.accountName}</span>
                  </p>
                  <p className="text-xs text-[#6E6A63]">
                    {seller.email} · Applied {new Date(seller.createdAt).toLocaleDateString("en-NG")} · Commission{" "}
                    {seller.commissionPercent}%
                  </p>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <Link
                      href={`/admin/sellers/${seller.id}`}
                      className="rounded-full border border-[#111111] px-4 py-1.5 text-xs font-semibold text-[#111111] hover:bg-[#111111] hover:text-white"
                    >
                      Open seller page
                    </Link>
                    {seller.status !== "approved" && (
                      <ActionButton
                        label="Approve"
                        tone="dark"
                        disabled={busyId === seller.id}
                        onClick={() => changeStatus(seller, "approved")}
                      />
                    )}
                    {seller.status !== "rejected" && seller.status !== "approved" && (
                      <ActionButton
                        label="Reject"
                        disabled={busyId === seller.id}
                        onClick={() => changeStatus(seller, "rejected")}
                      />
                    )}
                    {seller.status === "approved" && (
                      <ActionButton
                        label="Suspend"
                        disabled={busyId === seller.id}
                        onClick={() => changeStatus(seller, "suspended")}
                      />
                    )}
                    {(seller.status === "rejected" || seller.status === "suspended") && (
                      <ActionButton
                        label="Reopen to pending"
                        disabled={busyId === seller.id}
                        onClick={() => changeStatus(seller, "pending")}
                      />
                    )}
                    <ActionButton
                      label={busyId === seller.id ? "Deleting…" : "Delete"}
                      tone="danger"
                      disabled={busyId === seller.id}
                      onClick={() => removeSeller(seller)}
                    />
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ActionButton({
  label,
  onClick,
  disabled,
  tone = "light",
}: {
  label: string;
  onClick: () => void;
  disabled: boolean;
  tone?: "dark" | "light" | "danger";
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`rounded-full px-4 py-1.5 text-xs font-semibold transition disabled:opacity-60 ${
        tone === "dark"
          ? "bg-[#111111] text-white hover:bg-[#2A2A2A]"
          : tone === "danger"
            ? "border border-red-200 text-red-700 hover:bg-red-50"
            : "border border-[#DED9D0] text-[#111111] hover:border-[#111111]"
      }`}
    >
      {label}
    </button>
  );
}
