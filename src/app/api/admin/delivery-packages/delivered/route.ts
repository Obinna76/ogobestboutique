import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyAdminRequest } from "@/lib/firebase/require-admin";
import { DeliveredError, markOrderDelivered } from "@/lib/tracking/mark-delivered";

export const dynamic = "force-dynamic";

const bodySchema = z.object({ orderId: z.string().min(1) });

/** Admin: the package has reached the buyer. Starts the 3-day confirmation window. */
export async function POST(request: Request) {
  const check = await verifyAdminRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request." }, { status: 400 });

  try {
    await markOrderDelivered(parsed.data.orderId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof DeliveredError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[package-delivered]", error);
    return NextResponse.json({ error: "Could not mark this delivered. Try again." }, { status: 500 });
  }
}
