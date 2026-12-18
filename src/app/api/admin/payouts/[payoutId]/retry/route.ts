import { NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/firebase/require-admin";
import { releaseAndRetryPayout } from "@/lib/payouts/payouts";

export const dynamic = "force-dynamic";

/** Admin: releases a held payout (including ₦300,000+) and sends it again. */
export async function POST(request: Request, { params }: { params: Promise<{ payoutId: string }> }) {
  const check = await verifyAdminRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });
  const { payoutId } = await params;
  try {
    const status = await releaseAndRetryPayout(payoutId);
    return NextResponse.json({ ok: true, status });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not retry this payout.";
    return NextResponse.json({ error: message }, { status: 409 });
  }
}
