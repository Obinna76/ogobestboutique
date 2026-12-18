"use client";

import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { resolvePayoutAccount, type PaystackBankOption } from "@/lib/sellers/client";
import { inputClass, labelClass } from "@/components/partner/ui";

interface Props {
  banks: PaystackBankOption[];
  bankLoadError?: string | null;
  bankCode: string;
  accountNumber: string;
  onBankCodeChange: (code: string) => void;
  onAccountNumberChange: (value: string) => void;
  /** The account holder's name from Paystack once verified, or null until then. */
  onVerified: (accountName: string | null) => void;
}

interface CheckResult {
  key: string;
  accountName?: string;
  error?: string;
}

/**
 * Bank and account number. The account name is never typed: it is the name Paystack returns
 * for that number, shown here for the user to check. Changing either field clears the verified name.
 */
export function BankAccountFields({
  banks,
  bankLoadError,
  bankCode,
  accountNumber,
  onBankCodeChange,
  onAccountNumberChange,
  onVerified,
}: Props) {
  const key = bankCode && /^\d{10}$/.test(accountNumber) ? `${bankCode}|${accountNumber}` : "";
  const [result, setResult] = useState<CheckResult | null>(null);

  // Check with Paystack once both fields are complete. A short pause avoids a request on every keystroke.
  useEffect(() => {
    if (!key) return;
    let active = true;
    const [code, number] = key.split("|");
    const timer = setTimeout(() => {
      resolvePayoutAccount(code, number)
        .then((accountName) => {
          if (!active) return;
          setResult({ key, accountName });
          onVerified(accountName);
        })
        .catch((err: unknown) => {
          if (!active) return;
          setResult({ key, error: err instanceof Error ? err.message : "We could not verify this account." });
          onVerified(null);
        });
    }, 400);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [key, onVerified]);

  const current = result && result.key === key ? result : null;

  function changeBank(code: string) {
    onVerified(null);
    onBankCodeChange(code);
  }

  function changeNumber(value: string) {
    onVerified(null);
    onAccountNumberChange(value);
  }

  return (
    <div className="space-y-4">
      <label className={labelClass}>
        Bank
        <select className={inputClass} value={bankCode} onChange={(e) => changeBank(e.target.value)} disabled={banks.length === 0}>
          <option value="">{banks.length === 0 ? "Loading banks…" : "Choose your bank"}</option>
          {banks.map((bank, index) => (
            <option key={`${bank.code}-${index}`} value={bank.code}>
              {bank.name}
            </option>
          ))}
        </select>
        {bankLoadError && <span className="mt-1 block text-xs text-red-700">{bankLoadError}</span>}
      </label>

      <label className={labelClass}>
        Account number
        <input
          className={inputClass}
          inputMode="numeric"
          maxLength={10}
          value={accountNumber}
          onChange={(e) => changeNumber(e.target.value.replace(/\D/g, ""))}
          placeholder="10 digits"
        />
      </label>

      <div className="rounded-xl bg-[#F7F5F2] px-4 py-3 text-xs">
        {!key ? (
          <p className="text-[#6E6A63]">Choose your bank and enter the 10-digit account number. The account name appears here once it is checked.</p>
        ) : !current ? (
          <p className="text-[#6E6A63]">Checking the account with your bank…</p>
        ) : current.error ? (
          <p className="text-red-700">{current.error}</p>
        ) : (
          <p className="flex items-center gap-2 font-semibold text-green-700">
            <Check className="h-4 w-4 shrink-0" aria-hidden />
            Account name: {current.accountName}
          </p>
        )}
      </div>
    </div>
  );
}
