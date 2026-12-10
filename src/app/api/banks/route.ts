import { unstable_cache } from "next/cache";
import { NextResponse } from "next/server";
import { listNigerianBanks } from "@/lib/paystack/client";

export const dynamic = "force-dynamic";

/** Public bank list for customers entering a refund account. Cached for a day. */
const cachedBanks = unstable_cache(() => listNigerianBanks(), ["paystack-banks-public"], { revalidate: 86400 });

export async function GET() {
  try {
    return NextResponse.json({ banks: await cachedBanks() });
  } catch {
    return NextResponse.json({ error: "Could not load the bank list. Try again shortly." }, { status: 502 });
  }
}
