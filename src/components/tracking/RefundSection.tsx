"use client";

import { useEffect, useState, type FormEvent } from "react";
import { fetchPublicBanks, submitRefundDetails, type PublicBank } from "@/lib/tracking/order-lookup";
import { formatNaira } from "@/lib/utils/currency";
import type { OrderRefund } from "@/types/store";

const inputClass =
  "mt-1.5 h-10 w-full rounded-xl border border-[#DED9D0] bg-white px-3 text-xs text-[#111111] focus:border-[#111111] focus:outline-none";

const STATUS_TEXT: Record<Exclude<OrderRefund["status"], "awaiting_bank_details">, string> = {
  pending_admin_approval: "Bank details received. The store is reviewing your refund.",
  approved: "Your refund is approved and is being sent to your bank account.",
  refunded: "Your refund has been sent to your bank account.",
  rejected: "This refund was not approved. Contact the store on WhatsApp for details.",
};

/** Refunds for seller items cancelled after the 48-hour deadline. */
export function RefundSection({
  orderCode,
  phone,
  refunds: initialRefunds,
}: {
  orderCode: string;
  phone: string;
  refunds: OrderRefund[];
}) {
  const [refunds, setRefunds] = useState(initialRefunds);
  return (
    <div className="mt-4 space-y-3">
      {refunds.map((refund) =>
        refund.status === "awaiting_bank_details" ? (
          <RefundForm
            key={refund.id}
            orderCode={orderCode}
            phone={phone}
            refund={refund}
            onSent={(updated) => setRefunds((prev) => prev.map((r) => (r.id === updated.id ? updated : r)))}
          />
        ) : (
          <div key={refund.id} className="rounded-xl bg-white p-4 text-xs text-[#4D4942]">
            <p className="font-semibold text-[#111111]">Refund of {formatNaira(refund.amountKobo)}</p>
            <p className="mt-0.5">{STATUS_TEXT[refund.status]}</p>
          </div>
        ),
      )}
    </div>
  );
}

function RefundForm({
  orderCode,
  phone,
  refund,
  onSent,
}: {
  orderCode: string;
  phone: string;
  refund: OrderRefund;
  onSent: (refund: OrderRefund) => void;
}) {
  const [banks, setBanks] = useState<PublicBank[]>([]);
  const [bankCode, setBankCode] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetchPublicBanks()
      .then(setBanks)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load banks."));
  }, []);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const bankName = banks.find((b) => b.code === bankCode)?.name;
    if (!bankName) {
      setError("Choose your bank.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      onSent(
        await submitRefundDetails({
          orderCode,
          phone,
          refundId: refund.id,
          bankCode,
          bankName,
          accountNumber,
        }),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send your bank details.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 rounded-xl bg-white p-4 text-xs text-[#4D4942]">
      <p className="font-semibold text-[#111111]">Refund of {formatNaira(refund.amountKobo)} is ready</p>
      <p>
        One of your sellers did not deliver in time, so those items were cancelled. Enter the bank account
        you want the refund sent to.
      </p>
      <label className="block font-semibold text-[#111111]">
        Bank
        <select
          required
          value={bankCode}
          onChange={(e) => setBankCode(e.target.value)}
          className={inputClass}
          disabled={banks.length === 0}
        >
          <option value="">{banks.length === 0 ? "Loading banks…" : "Choose your bank"}</option>
          {banks.map((bank) => (
            <option key={bank.code} value={bank.code}>
              {bank.name}
            </option>
          ))}
        </select>
      </label>
      <label className="block font-semibold text-[#111111]">
        Account number
        <input
          type="text"
          inputMode="numeric"
          required
          maxLength={10}
          value={accountNumber}
          onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, ""))}
          placeholder="10 digits"
          className={inputClass}
        />
      </label>
      {error && (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={busy}
        className="h-10 rounded-full bg-[#111111] px-5 text-xs font-semibold text-white hover:bg-[#2A2A2A] disabled:opacity-60"
      >
        {busy ? "Sending…" : "Send bank details"}
      </button>
    </form>
  );
}
