"use client";

import { useEffect, useState, type ReactNode } from "react";
import { getClientAuth } from "@/lib/firebase/client";
import { useAccountStore } from "@/lib/store/account-store";
import { LiveSelfie } from "@/components/ui/LiveSelfie";
import { ErrorLine, PartnerCard } from "@/components/partner/ui";
import type { SelfieSubmit } from "@/lib/business/selfie-schema";

/**
 * Business accounts created before selfies were required must take one before using their workspace.
 * Accounts with no business record yet (new applicants) are not blocked.
 */
export function SelfieGate({ children }: { children: ReactNode }) {
  const status = useAccountStore((s) => s.status);
  const [required, setRequired] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (status !== "signed_in") return;
    let active = true;
    (async () => {
      const user = getClientAuth().currentUser;
      if (!user) return;
      const token = await user.getIdToken();
      const response = await fetch("/api/business/selfie", { headers: { Authorization: `Bearer ${token}` } });
      const data = (await response.json().catch(() => ({}))) as { required?: boolean };
      if (active) setRequired(response.ok && data.required === true);
    })().catch(() => {
      if (active) setRequired(false);
    });
    return () => {
      active = false;
    };
  }, [status]);

  if (status !== "signed_in" || required === null) return <>{children}</>;
  if (!required) return <>{children}</>;

  async function submit(selfie: SelfieSubmit) {
    setError(null);
    setBusy(true);
    try {
      const user = getClientAuth().currentUser;
      if (!user) throw new Error("Please log in first.");
      const token = await user.getIdToken();
      const response = await fetch("/api/business/selfie", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(selfie),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Could not save your selfie. Try again.");
      setRequired(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save your selfie. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <PartnerCard className="mx-auto max-w-md space-y-5 sm:p-7">
      <div>
        <p className="text-[11px] font-semibold tracking-[0.2em] text-[#6E6A63] uppercase">One more step</p>
        <h1 className="mt-1 font-sans text-xl font-extrabold tracking-tight text-[#111111]">Take your live selfie</h1>
        <p className="mt-1 text-xs text-[#4D4942]">Business accounts need a live selfie before they can use the workspace.</p>
      </div>
      {busy ? <p className="text-center text-sm text-[#6E6A63]">Saving your selfie…</p> : <LiveSelfie onCaptured={submit} />}
      <ErrorLine message={error} />
    </PartnerCard>
  );
}
