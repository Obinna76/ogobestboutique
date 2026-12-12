import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyAdminRequest } from "@/lib/firebase/require-admin";
import { CollectionError, markSellerCollected } from "@/lib/sellers/collection";

export const dynamic = "force-dynamic";

const bodySchema = z.object({ sellerId: z.string().min(1).max(200) });

/** Admin confirms a seller's goods were collected at the collection centre. */
export async function PATCH(request: Request, { params }: { params: Promise<{ orderId: string }> }) {
  const check = await verifyAdminRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Choose the seller to collect." }, { status: 400 });

  const { orderId } = await params;
  try {
    await markSellerCollected(orderId, parsed.data.sellerId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof CollectionError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("[collection]", error);
    return NextResponse.json({ error: "Could not confirm collection. Try again." }, { status: 500 });
  }
}
