"use client";

import { useState } from "react";
import { useAccountStore } from "@/lib/store/account-store";
import { describeAuthError, logInWithEmail } from "@/lib/firebase/account";
import { ErrorLine, PartnerCard, inputClass, labelClass } from "@/components/partner/ui";

/**
 * New partners create a partner-only account here (email and password). It is separate from
 * a customer account, so the same email cannot be used for both.
 */
export function PartnerSignUpCard() {
  const status = useAccountStore((s) => s.status);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (status === "signed_in" || status === "loading") return null;

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const response = await fetch("/api/partner/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Could not register your business.");
        return;
      }
      await logInWithEmail(email, password);
    } catch (err) {
      setError(describeAuthError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <PartnerCard>
      <p className="font-sans text-base font-bold">New here? Register a business</p>
      <p className="mt-1 text-xs text-[#6E6A63]">
        Use a different email from your customer account. A registered business cannot shop on the store.
      </p>
      <form onSubmit={handleSubmit} className="mt-4 space-y-3">
        <div>
          <label htmlFor="partner-name" className={labelClass}>Full name</label>
          <input id="partner-name" className={inputClass} value={name} onChange={(e) => setName(e.target.value)} required />
        </div>
        <div>
          <label htmlFor="partner-email" className={labelClass}>Email</label>
          <input id="partner-email" type="email" className={inputClass} value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <div>
          <label htmlFor="partner-password" className={labelClass}>Password (at least 6 characters)</label>
          <input id="partner-password" type="password" className={inputClass} value={password} onChange={(e) => setPassword(e.target.value)} minLength={6} required />
        </div>
        <ErrorLine message={error} />
        <button
          type="submit"
          disabled={busy}
          className="h-11 w-full rounded-full bg-[#111111] text-xs font-semibold text-white hover:bg-[#2A2A2A] disabled:opacity-60"
        >
          {busy ? "Registering your business…" : "Register a business"}
        </button>
      </form>
    </PartnerCard>
  );
}
