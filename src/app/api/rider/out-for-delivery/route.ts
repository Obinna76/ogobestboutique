import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyRiderRequest } from "@/lib/firebase/require-rider";
import { HandoverError, assertRiderOwnsPackage } from "@/lib/collection/handover";
import { PackageError, markPackageOutForDelivery } from "@/lib/collection/dispatch";

export const dynamic = "force-dynamic";

const bodySchema = z.object({ orderId: z.string().min(1), sellerId: z.string().min(1) });

/** Rider: this package is out for delivery to the buyer. */
export async function POST(request: Request) {
  const check = await verifyRiderRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  try {
    await assertRiderOwnsPackage(parsed.data.orderId, parsed.data.sellerId, check.uid);
    await markPackageOutForDelivery(parsed.data.orderId, parsed.data.sellerId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof HandoverError || error instanceof PackageError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("[rider-out]", error);
    return NextResponse.json({ error: "Could not update this package." }, { status: 500 });
  }
}
