import { NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/firebase/require-admin";
import { sendNextBatch } from "@/lib/promotions/promotions";

export const dynamic = "force-dynamic";
/** One batch of 40 emails with pacing takes about 25 seconds. */
export const maxDuration = 60;

/** Sends the next batch. The admin page calls this repeatedly until `done` is true. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const check = await verifyAdminRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });
  try {
    const result = await sendNextBatch((await params).id);
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Sending stopped." }, { status: 500 });
  }
}
