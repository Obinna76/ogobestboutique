import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyRiderRequest } from "@/lib/firebase/require-rider";
import { HandoverError, acceptPackage } from "@/lib/collection/handover";

export const dynamic = "force-dynamic";

const bodySchema = z.object({ orderId: z.string().min(1), sellerId: z.string().min(1) });

/** Rider: accepts a package offered in their state. The first rider to accept keeps it. */
export async function POST(request: Request) {
  const check = await verifyRiderRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  try {
    await acceptPackage(check.uid, parsed.data.orderId, parsed.data.sellerId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof HandoverError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[rider-accept]", error);
    return NextResponse.json({ error: "Could not accept this delivery. Try again." }, { status: 500 });
  }
}
