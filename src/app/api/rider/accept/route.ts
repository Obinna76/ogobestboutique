import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyRiderRequest } from "@/lib/firebase/require-rider";
import { HandoverError, acceptPackage, acceptShopPickup } from "@/lib/collection/handover";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  orderId: z.string().min(1),
  sellerId: z.string().min(1),
  kind: z.enum(["handover", "shop"]).default("handover"),
});

/** Rider: accepts a package offered in their state. The first rider to accept keeps it. */
export async function POST(request: Request) {
  const check = await verifyRiderRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  try {
    const { orderId, sellerId, kind } = parsed.data;
    if (kind === "shop") {
      await acceptShopPickup(check.uid, orderId, sellerId);
    } else {
      await acceptPackage(check.uid, orderId, sellerId);
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof HandoverError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[rider-accept]", error);
    return NextResponse.json({ error: "Could not accept this delivery. Try again." }, { status: 500 });
  }
}
