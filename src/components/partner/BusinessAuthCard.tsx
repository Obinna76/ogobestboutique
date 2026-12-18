"use client";

import { useState, type FormEvent } from "react";
import { useAccountStore } from "@/lib/store/account-store";
import { describeAuthError, logInWithEmail, sendPasswordReset } from "@/lib/firebase/account";
import { PartnerCard, ErrorLine, NoticeLine } from "@/components/partner/ui";

type View = "login" | "join" | "reset";

const inputClass =
  "mt-1.5 h-11 w-full rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-4 text-sm text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none";
const labelClass = "block text-xs font-semibold text-[#111111]";
const buttonClass =
  "h-11 w-full rounded-full bg-[#111111] text-xs font-semibold tracking-wider text-white uppercase transition hover:bg-[#2A2A2A] disabled:opacity-60";

/**
 * Sign-in for a business workspace, styled like the customer login. Email and password only.
 * "Join" under the form registers a business account of this type. Hidden once signed in.
 */
export function BusinessAuthCard({ businessType }: { businessType: "seller" | "rider" | "collection officer" }) {
  const status = useAccountStore((s) => s.status);
  const [view, setView] = useState<View>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (status === "signed_in" || status === "loading") return null;

  function switchView(next: View) {
    setView(next);
    setError(null);
    setNotice(null);
  }

  async function handleLogin(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await logInWithEmail(email, password);
    } catch (err) {
      setError(describeAuthError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleJoin(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const response = await fetch("/api/partner/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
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

  async function handleReset(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await sendPasswordReset(email);
      setNotice(`If an account exists for ${email}, a reset link is on its way.`);
    } catch (err) {
      setError(describeAuthError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <PartnerCard className="mx-auto w-full max-w-md p-7">
      <h2 className="font-sans text-lg font-extrabold text-[#111111]">
        {view === "login" && `Log in to your ${businessType} account`}
        {view === "join" && `Join as a ${businessType}`}
        {view === "reset" && "Reset your password"}
      </h2>

      {view === "login" && (
        <form onSubmit={handleLogin} className="mt-5 space-y-4">
          <label className={labelClass}>
            Email
            <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
          </label>
          <label className={labelClass}>
            Password
            <input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} />
          </label>
          <div className="text-right">
            <button type="button" onClick={() => switchView("reset")} className="text-xs font-semibold text-[#111111] hover:underline">
              Forgot password?
            </button>
          </div>
          <button type="submit" disabled={busy} className={buttonClass}>
            {busy ? "Logging in…" : "Log In"}
          </button>
          <ErrorLine message={error} />
          <p className="pt-2 text-center text-xs text-[#6E6A63]">
            New here?{" "}
            <button type="button" onClick={() => switchView("join")} className="font-semibold text-[#111111] hover:underline">
              Join as a {businessType}
            </button>
          </p>
        </form>
      )}

      {view === "join" && (
        <form onSubmit={handleJoin} className="mt-5 space-y-4">
          <p className="text-xs text-[#6E6A63]">Use a different email from your customer account. A business account cannot shop on the store.</p>
          <label className={labelClass}>
            Email
            <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
          </label>
          <label className={labelClass}>
            Password (at least 6 characters)
            <input type="password" autoComplete="new-password" minLength={6} required value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} />
          </label>
          <button type="submit" disabled={busy} className={buttonClass}>
            {busy ? "Joining…" : "Join"}
          </button>
          <ErrorLine message={error} />
          <p className="pt-2 text-center text-xs text-[#6E6A63]">
            Already have an account?{" "}
            <button type="button" onClick={() => switchView("login")} className="font-semibold text-[#111111] hover:underline">
              Log in
            </button>
          </p>
        </form>
      )}

      {view === "reset" && (
        <form onSubmit={handleReset} className="mt-5 space-y-4">
          <p className="text-xs text-[#6E6A63]">Enter your email and we will send you a link to reset your password.</p>
          <label className={labelClass}>
            Email
            <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
          </label>
          <button type="submit" disabled={busy} className={buttonClass}>
            {busy ? "Sending…" : "Send Reset Link"}
          </button>
          <ErrorLine message={error} />
          <NoticeLine message={notice} />
          <button type="button" onClick={() => switchView("login")} className="text-xs font-semibold text-[#111111] hover:underline">
            Back to log in
          </button>
        </form>
      )}
    </PartnerCard>
  );
}
