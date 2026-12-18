import { NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/firebase/require-admin";
import { listAllPayouts } from "@/lib/payouts/payouts";

export const dynamic = "force-dynamic";

/** Admin: recent payouts to sellers and riders. */
export async function GET(request: Request) {
  const check = await verifyAdminRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });
  try {
    return NextResponse.json({ payouts: await listAllPayouts() });
  } catch (error) {
    console.error("[admin-payouts]", error);
    return NextResponse.json({ error: "Could not load payouts." }, { status: 500 });
  }
}
