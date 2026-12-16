"use client";

import { SelfieReview } from "@/components/admin/SelfieReview";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { BadgeCheck, ArrowLeft } from "lucide-react";
import { saveProductReview, subscribeToAdminProducts } from "@/lib/data/admin-sync";
import { fetchAdminSellers, setAdminSellerState, setAdminSellerStatus } from "@/lib/sellers/client";
import { formatNaira } from "@/lib/utils/currency";
import { getProductTotalStock } from "@/lib/utils/catalog";
import { stateName } from "@/lib/constants/nigeria-states";
import { StateSelect } from "@/components/account/AuthModal";
import type { Product, Seller, SellerStatus } from "@/types/store";

const REVIEW_STYLE: Record<NonNullable<Product["reviewStatus"]>, string> = {
  pending: "border-amber-200 bg-amber-50 text-amber-700",
  approved: "border-emerald-200 bg-emerald-50 text-emerald-700",
  rejected: "border-red-200 bg-red-50 text-red-700",
};

const REVIEW_LABEL: Record<NonNullable<Product["reviewStatus"]>, string> = {
  pending: "Awaiting review",
  approved: "Approved",
  rejected: "Rejected",
};

export function AdminSellerDetail({ sellerId }: { sellerId: string }) {
  const [seller, setSeller] = useState<Seller | null>(null);
  const [sellerLoaded, setSellerLoaded] = useState(false);
  const [products, setProducts] = useState<Product[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [stateDraft, setStateDraft] = useState("");

  useEffect(() => {
    fetchAdminSellers()
      .then((list) => setSeller(list.find((s) => s.id === sellerId) ?? null))
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load this seller."))
      .finally(() => setSellerLoaded(true));
  }, [sellerId]);

  useEffect(() => {
    return subscribeToAdminProducts(
      (all) => setProducts(all.filter((p) => p.sellerId === sellerId)),
      (err) => setError(err.message),
    );
  }, [sellerId]);

  async function changeStatus(status: SellerStatus) {
    if (!seller) return;
    setBusyId("seller");
    setError(null);
    try {
      setSeller(await setAdminSellerStatus(seller.id, status));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update this seller.");
    } finally {
      setBusyId(null);
    }
  }

  async function saveSellerState() {
    if (!seller || !stateDraft) return;
    setBusyId("seller");
    setError(null);
    try {
      setSeller(await setAdminSellerState(seller.id, stateDraft));
      setStateDraft("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update the state.");
    } finally {
      setBusyId(null);
    }
  }

  async function reviewProduct(productId: string, decision: "approved" | "rejected") {
    setBusyId(productId);
    setError(null);
    try {
      await saveProductReview(productId, decision);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update this product.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <Link href="/admin" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#111111] hover:underline">
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to dashboard
      </Link>

      {error && (
        <p role="alert" className="rounded-xl bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
          {error}
        </p>
      )}

      {sellerLoaded && !seller && <p className="text-sm text-[#6E6A63]">Seller not found.</p>}

      {seller && (
        <section className="rounded-2xl border border-[#ECE8E1] bg-surface p-5">
          <style>{`@keyframes seller-details-in{from{opacity:0;transform:translateY(-4px)}to{opacity:1;transform:none}}`}</style>

          <div className="flex items-center gap-4">
            <div className="relative h-14 w-20 shrink-0 overflow-hidden rounded-lg bg-[#EFEDE8]">
              <Image src={seller.shopFrontImage.url} alt={seller.shopFrontImage.alt} fill sizes="80px" className="object-cover" />
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <BadgeCheck className="h-4 w-4 shrink-0 text-amber-500" aria-label="Seller" />
                <h1 className="truncate font-sans text-lg font-extrabold text-[#111111]">{seller.businessName}</h1>
                <span className="rounded-full border border-[#DED9D0] px-2.5 py-0.5 text-[11px] font-semibold capitalize text-[#111111]">
                  {seller.status}
                </span>
              </div>
              <p className="truncate text-xs text-[#4D4942]">{seller.email}</p>
              <p className="truncate text-xs text-[#4D4942]">{seller.businessAddress}</p>
              <p className="text-xs text-[#6E6A63]">
                {products?.length ?? 0} {products?.length === 1 ? "product" : "products"}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setDetailsOpen((open) => !open)}
              aria-expanded={detailsOpen}
              aria-controls="seller-details"
              aria-label={detailsOpen ? "Hide seller details" : "Show seller details"}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#DED9D0] text-xs text-[#111111] transition hover:border-[#111111]"
            >
              {detailsOpen ? "▲" : "▼"}
            </button>
          </div>

          {detailsOpen && (
            <div
              id="seller-details"
              className="mt-5 space-y-5 border-t border-[#ECE8E1] pt-5"
              style={{ animation: "seller-details-in 200ms ease-out" }}
            >
              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                <Detail label="Address" value={seller.businessAddress} />
                <Detail label="Email" value={seller.email} />
                <Detail label="Bank" value={seller.bank.bankName} />
                <Detail label="Account number" value={seller.bank.accountNumber} />
                <Detail label="Account name" value={seller.bank.accountName} />
                <Detail label="Commission" value={`${seller.commissionPercent}%`} />
                <Detail label="Applied" value={new Date(seller.createdAt).toLocaleDateString("en-NG")} />
                <Detail label="State" value={stateName(seller.state) || "Not set"} />
              </dl>

              <SelfieReview selfie={seller.selfie} />

              <div className="flex flex-wrap items-end gap-2">
                <div className="min-w-56 flex-1">
                  <p className="mb-1 text-xs font-semibold text-[#6E6A63]">Change state (admin only)</p>
                  <StateSelect value={stateDraft} onChange={setStateDraft} />
                </div>
                <ActionButton
                  label="Save state"
                  dark
                  disabled={busyId === "seller" || !stateDraft}
                  onClick={saveSellerState}
                />
              </div>

              <div className="flex flex-wrap gap-2">
                {seller.status !== "approved" && (
                  <ActionButton label="Approve" dark disabled={busyId === "seller"} onClick={() => changeStatus("approved")} />
                )}
                {seller.status !== "rejected" && seller.status !== "approved" && (
                  <ActionButton label="Reject" disabled={busyId === "seller"} onClick={() => changeStatus("rejected")} />
                )}
                {seller.status === "approved" && (
                  <ActionButton label="Suspend" disabled={busyId === "seller"} onClick={() => changeStatus("suspended")} />
                )}
                {(seller.status === "rejected" || seller.status === "suspended") && (
                  <ActionButton label="Reopen to pending" disabled={busyId === "seller"} onClick={() => changeStatus("pending")} />
                )}
              </div>
            </div>
          )}
        </section>
      )}

      <section className="space-y-4">
        <h2 className="font-sans text-base font-bold text-[#111111]">
          Products posted {products ? `(${products.length})` : ""}
        </h2>

        {products === null && <p className="text-sm text-[#6E6A63]">Loading products…</p>}
        {products?.length === 0 && (
          <p className="rounded-2xl border border-dashed border-[#DED9D0] p-6 text-center text-sm text-[#6E6A63]">
            This seller has not posted any products yet.
          </p>
        )}

        {products?.map((product) => (
          <div
            key={product.id}
            className="flex flex-col gap-4 rounded-2xl border border-[#ECE8E1] bg-surface p-4 sm:flex-row sm:items-center"
          >
            <div className="relative h-16 w-14 shrink-0 overflow-hidden rounded-lg bg-[#EFEDE8]">
              <Image
                src={product.images[0]?.url || "/images/placeholder-product.svg"}
                alt={product.name}
                fill
                sizes="56px"
                className="object-cover"
              />
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <p className="text-sm font-bold text-[#111111]">{product.name}</p>
              <p className="text-xs text-[#6E6A63]">
                {formatNaira(product.priceKobo)} · {getProductTotalStock(product)} units in stock ·{" "}
                {product.isPublished ? "Live in shop" : "Not live"}
              </p>
              {product.reviewStatus && (
                <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${REVIEW_STYLE[product.reviewStatus]}`}>
                  {REVIEW_LABEL[product.reviewStatus]}
                </span>
              )}
            </div>
            {product.reviewStatus === "pending" && (
              <div className="flex gap-2">
                <ActionButton label="Approve" dark disabled={busyId === product.id} onClick={() => reviewProduct(product.id, "approved")} />
                <ActionButton label="Reject" disabled={busyId === product.id} onClick={() => reviewProduct(product.id, "rejected")} />
              </div>
            )}
          </div>
        ))}
      </section>
    </main>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-semibold text-[#6E6A63]">{label}</dt>
      <dd className="break-words text-[#111111]">{value}</dd>
    </div>
  );
}

function ActionButton({
  label,
  onClick,
  disabled,
  dark = false,
}: {
  label: string;
  onClick: () => void;
  disabled: boolean;
  dark?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`rounded-full px-4 py-1.5 text-xs font-semibold transition disabled:opacity-60 ${
        dark ? "bg-[#111111] text-white hover:bg-[#2A2A2A]" : "border border-[#DED9D0] text-[#111111] hover:border-[#111111]"
      }`}
    >
      {label}
    </button>
  );
}
