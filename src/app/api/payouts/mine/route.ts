import { NextResponse } from "next/server";
import { verifyUserRequest } from "@/lib/firebase/require-user";
import { listPayoutsForPayee } from "@/lib/payouts/payouts";

export const dynamic = "force-dynamic";

/** A seller or rider sees their own payouts. The payee is always the signed-in user. */
export async function GET(request: Request) {
  const check = await verifyUserRequest(request, "partner");
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });
  try {
    return NextResponse.json({ payouts: await listPayoutsForPayee(check.uid) });
  } catch (error) {
    console.error("[my-payouts]", error);
    return NextResponse.json({ error: "Could not load payouts." }, { status: 500 });
  }
}
