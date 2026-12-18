"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAccountStore } from "@/lib/store/account-store";
import { fetchMyOfficer } from "@/lib/officers/client";
import { fetchMyRider } from "@/lib/riders/client";
import { fetchMySeller } from "@/lib/sellers/client";

/**
 * On /business: a signed-in person with exactly one approved business role goes straight to
 * that dashboard. Several roles, or none, keep the workspace cards showing.
 */
export function HubRedirect() {
  const status = useAccountStore((s) => s.status);
  const router = useRouter();

  useEffect(() => {
    if (status !== "signed_in") return;
    let active = true;
    Promise.all([
      fetchMyRider().catch(() => null),
      fetchMySeller().catch(() => null),
      fetchMyOfficer().catch(() => null),
    ]).then(([rider, seller, officer]) => {
      if (!active) return;
      const approved: string[] = [];
      if (rider?.status === "approved") approved.push("/business/rider");
      if (seller?.status === "approved") approved.push("/business/seller");
      if (officer?.status === "approved") approved.push("/business/collection");
      if (approved.length === 1) router.replace(approved[0]);
    });
    return () => {
      active = false;
    };
  }, [status, router]);

  return null;
}
