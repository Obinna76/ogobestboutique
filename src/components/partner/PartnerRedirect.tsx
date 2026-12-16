"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAccountStore } from "@/lib/store/account-store";
import { fetchMyRider } from "@/lib/riders/client";
import { fetchMySeller } from "@/lib/sellers/client";
import { fetchMyOfficer } from "@/lib/officers/client";

/** Customer-only pages. Partners who open these are sent to their own workspace. */
const CUSTOMER_PREFIXES = ["/account", "/likes", "/track", "/orders"];

function isCustomerPage(pathname: string): boolean {
  return CUSTOMER_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

/** Sends a signed-in rider, seller or collection officer from a customer page to their workspace. */
export function PartnerRedirect() {
  const pathname = usePathname();
  const router = useRouter();
  const status = useAccountStore((s) => s.status);

  useEffect(() => {
    if (status !== "signed_in" || !isCustomerPage(pathname)) return;
    let active = true;
    Promise.all([
      fetchMyRider().catch(() => null),
      fetchMySeller().catch(() => null),
      fetchMyOfficer().catch(() => null),
    ]).then(([rider, seller, officer]) => {
      if (!active) return;
      const workspaces = [
        rider && "/business/rider",
        seller && "/business/seller",
        officer && "/business/collection",
      ].filter((href): href is string => typeof href === "string");
      if (workspaces.length === 0) return;
      // One role goes straight to its workspace; more than one goes to the partner chooser.
      router.replace(workspaces.length === 1 ? workspaces[0] : "/business");
    });
    return () => {
      active = false;
    };
  }, [pathname, status, router]);

  return null;
}
