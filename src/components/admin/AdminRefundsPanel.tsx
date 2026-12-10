"use client";

import { useEffect, useMemo, useState } from "react";
import { fetchAdminSellers, setAdminRefundAction } from "@/lib/sellers/client";
import { formatNaira } from "@/lib/utils/currency";
import type { Order, OrderRefund, Seller } from "@/types/store";

const STATUS_LABEL: Record<OrderRefund["status"], string> = {
  awaiting_bank_details: "Waiting for customer bank details",
  pending_admin_approval: "Needs your approval",
  approved: "Approved: send money, then mark refunded",
  refunded: "Refunded",
  rejected: "Rejected",
};

interface RefundRow {
  order: Order;
  refund: OrderRefund;
}

/** Refunds for cancelled seller items. The admin sends the money by hand, then marks it here. */
export function AdminRefundsPanel({ orders }: { orders: Order[] }) {
  const [sellers, setSellers] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchAdminSellers()
      .then((list: Seller[]) => setSellers(Object.fromEntries(list.map((s) => [s.id, s.businessName]))))
      .catch(() => setSellers({}));
  }, []);

  const rows = useMemo<RefundRow[]>(() => {
    const all = orders.flatMap((order) => (order.refunds ?? []).map((refund) => ({ order, refund })));
    const open = all.filter((r) => r.refund.status !== "refunded" && r.refund.status !== "rejected");
    return (open.length > 0 ? open : all).sort((a, b) => b.refund.createdAt.localeCompare(a.refund.createdAt));
  }, [orders]);

  async function act(row: RefundRow, action: "approve" | "reject" | "mark_refunded") {
    setBusyId(row.refund.id);
    setError(null);
    try {
      await setAdminRefundAction(row.order.id, row.refund.id, action);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update this refund.");
    } finally {
      setBusyId(null);
    }
  }

  if (rows.length === 0) return null;

  return (
    <div className="space-y-3 rounded-2xl border border-[#ECE8E1] bg-surface p-5">
      <h3 className="font-sans text-sm font-bold text-[#111111]">Refunds for late deliveries</h3>
      {error && (
        <p role="alert" className="text-xs text-red-700">
          {error}
        </p>
      )}
      {rows.map(({ order, refund }) => (
        <div key={refund.id} className="flex flex-col gap-3 rounded-xl border border-[#ECE8E1] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 space-y-1 text-xs text-[#4D4942]">
            <p className="font-semibold text-[#111111]">
              {formatNaira(refund.amountKobo)} · order {order.orderCode} · {sellers[refund.sellerId] ?? "Seller"}
            </p>
            <p>{STATUS_LABEL[refund.status]}</p>
            {refund.customerBank && (
              <p>
                Pay to: {refund.customerBank.accountName} · {refund.customerBank.bankName} ·{" "}
                {refund.customerBank.accountNumber}
              </p>
            )}
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            {refund.status === "pending_admin_approval" && (
              <>
                <button
                  type="button"
                  disabled={busyId === refund.id}
                  onClick={() => act({ order, refund }, "approve")}
                  className="rounded-full bg-[#111111] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#2A2A2A] disabled:opacity-60"
                >
                  Approve
                </button>
                <button
                  type="button"
                  disabled={busyId === refund.id}
                  onClick={() => act({ order, refund }, "reject")}
                  className="rounded-full border border-red-200 px-4 py-1.5 text-xs font-semibold text-red-700 disabled:opacity-60"
                >
                  Reject
                </button>
              </>
            )}
            {refund.status === "approved" && (
              <button
                type="button"
                disabled={busyId === refund.id}
                onClick={() => act({ order, refund }, "mark_refunded")}
                className="rounded-full bg-[#111111] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#2A2A2A] disabled:opacity-60"
              >
                Mark as refunded
              </button>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
