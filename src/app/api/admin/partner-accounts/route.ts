import { NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/firebase/require-admin";
import { markExistingPartnerAccounts } from "@/lib/partner/partner-accounts";

export const dynamic = "force-dynamic";

/** Admin only, run once: marks accounts that already have a rider, seller or officer record as partners. */
export async function POST(request: Request) {
  const check = await verifyAdminRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });
  try {
    return NextResponse.json(await markExistingPartnerAccounts());
  } catch (error) {
    console.error("[partner-accounts-migration]", error);
    return NextResponse.json({ error: "Could not update partner accounts." }, { status: 500 });
  }
}
