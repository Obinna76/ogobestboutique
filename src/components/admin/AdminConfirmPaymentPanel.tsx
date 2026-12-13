"use client";

import { useMemo } from "react";
import { useAdminStore } from "@/lib/store/admin-store";
import { formatNaira } from "@/lib/utils/currency";
import type { Order } from "@/types/store";

/** Orders still waiting for money to arrive: Paystack not yet paid, or a bank transfer not yet confirmed. */
export function isAwaitingPayment(order: Order): boolean {
  return order.paymentStatus === "pending" || order.paymentStatus === "awaiting_transfer";
}

const METHOD_LABEL: Record<Order["paymentMethod"], string> = {
  paystack: "Paystack",
  bank_transfer: "Bank transfer",
  pay_on_pickup: "Pay on pickup",
  pay_on_delivery: "Pay on delivery",
};

/** Lists every order awaiting payment, so the admin can confirm each one once the money has arrived. */
export function AdminConfirmPaymentPanel({ orders }: { orders: Order[] }) {
  const updatePaymentStatus = useAdminStore((state) => state.updatePaymentStatus);

  const awaiting = useMemo(
    () => orders.filter(isAwaitingPayment).sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    [orders],
  );

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-sans text-base font-bold text-[#111111]">Confirm Payment</h2>
        <p className="mt-1 text-xs text-[#6E6A63]">
          Orders waiting for payment. Confirm each one once the money has arrived. Oldest first.
        </p>
      </div>

      {awaiting.length === 0 ? (
        <p className="rounded-2xl border border-[#ECE8E1] bg-white px-4 py-6 text-center text-sm text-[#6E6A63]">
          No orders are waiting for payment.
        </p>
      ) : (
        <ul className="divide-y divide-[#ECE8E1] overflow-hidden rounded-2xl border border-[#ECE8E1] bg-white">
          {awaiting.map((order) => (
            <li key={order.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-[#111111]">
                  <span className="font-mono">{order.orderCode}</span> · {order.customer.fullName}
                </p>
                <p className="mt-0.5 text-[11px] text-[#6E6A63]">
                  {METHOD_LABEL[order.paymentMethod]} · {new Date(order.createdAt).toLocaleString("en-NG")} ·{" "}
                  {order.customer.phone}
                </p>
              </div>
              <span className="text-sm font-bold text-[#111111]">{formatNaira(order.totalKobo)}</span>
              <button
                type="button"
                onClick={() => updatePaymentStatus(order.id, "paid")}
                className="rounded-full bg-[#111111] px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-[#2A2A2A]"
              >
                Confirm payment
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
