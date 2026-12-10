import { unstable_cache } from "next/cache";
import { NextResponse } from "next/server";
import { listNigerianBanks } from "@/lib/paystack/client";
import { verifyUserRequest } from "@/lib/firebase/require-user";

export const dynamic = "force-dynamic";

/** Bank list changes rarely, so it is cached for a day. */
const cachedBanks = unstable_cache(() => listNigerianBanks(), ["paystack-banks"], { revalidate: 86400 });

/** Banks a seller can choose for payouts. Requires sign-in. */
export async function GET(request: Request) {
  const check = await verifyUserRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });

  try {
    const banks = await cachedBanks();
    return NextResponse.json({ banks });
  } catch {
    return NextResponse.json({ error: "Could not load the bank list. Try again shortly." }, { status: 502 });
  }
}
