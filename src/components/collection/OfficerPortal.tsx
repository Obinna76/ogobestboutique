"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { getClientAuth, isFirebaseClientConfigured } from "@/lib/firebase/client";
import { useAccountStore } from "@/lib/store/account-store";
import { PartnerCard, PartnerHeader, StatusBadge } from "@/components/partner/ui";
import { OfficerApplyForm } from "@/components/collection/OfficerApplyForm";
import { fetchMyOfficer } from "@/lib/officers/client";
import { stateName } from "@/lib/constants/nigeria-states";
import type { CollectionOfficer } from "@/types/store";

type Gate = "checking" | "signed_out" | "officer" | "applicant";

/** /business/collection: apply to run a state's centre, see the status, or go to your centre. */
export function OfficerPortal() {
  const router = useRouter();
  const openAuth = useAccountStore((s) => s.openAuth);
  const [gate, setGate] = useState<Gate>(() => (isFirebaseClientConfigured() ? "checking" : "signed_out"));
  const [officer, setOfficer] = useState<CollectionOfficer | null>(null);

  useEffect(() => {
    if (!isFirebaseClientConfigured()) return;
    return onAuthStateChanged(getClientAuth(), async (user) => {
      if (!user) {
        setGate("signed_out");
        return;
      }
      const result = await user.getIdTokenResult(true);
      const record = await fetchMyOfficer().catch(() => null);
      setOfficer(record);
      if (result.claims.collectionOfficer === true && record?.status === "approved") {
        router.replace(`/business/collection/${record.state}`);
        setGate("officer");
        return;
      }
      setGate("applicant");
    });
  }, [router]);

  if (gate === "checking" || gate === "officer") {
    return <p className="p-8 text-center text-sm text-[#6E6A63]">Opening your collection centre…</p>;
  }

  if (gate === "signed_out") {
    return (
      <div className="space-y-6">
        <PartnerHeader eyebrow="Collection officer" title="Run your state's collection centre" subtitle="Apply to be a collection officer, or sign in if you already have an account." />
        <PartnerCard className="mx-auto max-w-md text-center">
          <p className="text-sm text-[#4D4942]">Sign in to apply or to open your centre.</p>
          <button
            type="button"
            onClick={() => openAuth()}
            className="mt-5 h-11 rounded-full bg-[#111111] px-6 text-xs font-semibold text-white hover:bg-[#2A2A2A]"
          >
            Sign in
          </button>
        </PartnerCard>
      </div>
    );
  }

  if (!officer) {
    return (
      <div className="space-y-6">
        <PartnerHeader eyebrow="Collection officer" title="Apply to run a collection centre" subtitle="The admin reviews every application. Once approved you can confirm goods and hand buckets to the bus company for your state." />
        <OfficerApplyForm onSubmitted={setOfficer} />
      </div>
    );
  }

  const message =
    officer.status === "rejected"
      ? "Your application was not approved. Contact the store for more information."
      : officer.status === "approved"
        ? "Your application is approved. Sign out and sign back in to open your centre."
        : "Your application is under review. We will tell you when you are approved.";

  return (
    <div className="space-y-6">
      <PartnerHeader eyebrow="Collection officer" title="Application" subtitle={`Collection centre: ${stateName(officer.state)}`} />
      <PartnerCard className="mx-auto max-w-md space-y-3 text-center">
        <StatusBadge status={officer.status} />
        <p className="text-sm text-[#4D4942]">{message}</p>
        <button
          type="button"
          onClick={() => isFirebaseClientConfigured() && signOut(getClientAuth())}
          className="h-10 rounded-full border border-[#111111] px-5 text-xs font-semibold text-[#111111] hover:bg-[#111111] hover:text-white"
        >
          Sign out
        </button>
      </PartnerCard>
    </div>
  );
}
