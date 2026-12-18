"use client";

import { useEffect, useState, type FormEvent } from "react";
import { BankAccountFields } from "@/components/partner/BankAccountFields";
import { PartnerCard } from "@/components/partner/ui";
import { fetchBankOptions, savePayoutBank, type PaystackBankOption } from "@/lib/sellers/client";
import type { PayoutBankAccount } from "@/types/store";

interface Props {
  /** The saved payout account, if there is one. */
  bank?: PayoutBankAccount;
  onSaved: (bank: PayoutBankAccount) => void;
}

/** Bank and account number for payouts. Saving needs a verified account name. */
export function PayoutAccountCard({ bank, onSaved }: Props) {
  const [banks, setBanks] = useState<PaystackBankOption[]>([]);
  const [bankLoadError, setBankLoadError] = useState<string | null>(null);
  const [bankCode, setBankCode] = useState(bank?.bankCode ?? "");
  const [accountNumber, setAccountNumber] = useState(bank?.accountNumber ?? "");
  const [verifiedName, setVerifiedName] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    fetchBankOptions()
      .then(setBanks)
      .catch((err: unknown) => setBankLoadError(err instanceof Error ? err.message : "Could not load banks."));
  }, []);

  const unchanged = !!bank && bank.bankCode === bankCode && bank.accountNumber === accountNumber;
  const canSave = !!verifiedName && !unchanged && !busy;

  async function handleSave(event: FormEvent) {
    event.preventDefault();
    if (!canSave) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const saved = await savePayoutBank(bankCode, accountNumber);
      setNotice(`Payouts will go to ${saved.accountName} at ${saved.bankName}.`);
      onSaved(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save your account.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSave}>
      <PartnerCard className="space-y-5 sm:p-6">
        <div>
          <h2 className="font-sans text-base font-bold text-[#111111]">Payout account</h2>
          <p className="mt-1 text-xs text-[#6E6A63]">
            {bank
              ? `Paid to ${bank.accountName} · ${bank.bankName}. Changing it takes 24 hours before the next payout.`
              : "Add the account your payouts should go to. The name is checked with your bank."}
          </p>
        </div>

        <BankAccountFields
          banks={banks}
          bankLoadError={bankLoadError}
          bankCode={bankCode}
          accountNumber={accountNumber}
          onBankCodeChange={setBankCode}
          onAccountNumberChange={setAccountNumber}
          onVerified={setVerifiedName}
        />

        {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
        {notice && <p className="text-xs font-semibold text-green-700">{notice}</p>}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={!canSave}
            className="h-11 rounded-full bg-[#111111] px-6 text-xs font-semibold text-white hover:bg-[#2A2A2A] disabled:opacity-40"
          >
            {busy ? "Saving…" : bank ? "Change account" : "Save account"}
          </button>
        </div>
      </PartnerCard>
    </form>
  );
}

/**
 * Pop-up shown whenever a seller or rider with no payout account opens their page.
 * It can be closed for this visit only; it returns on the next visit until an account is saved.
 */
export function PayoutAccountPrompt({ bank, onSaved }: Props) {
  const [dismissed, setDismissed] = useState(false);
  if (bank || dismissed) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center" role="dialog" aria-modal="true" aria-label="Add your payout account">
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto space-y-3">
        <PayoutAccountCard onSaved={onSaved} />
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="w-full rounded-full bg-white py-3 text-xs font-semibold text-[#111111]"
        >
          Not now
        </button>
      </div>
    </div>
  );
}
