import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyOfficerRequest } from "@/lib/firebase/require-officer";
import { getAdminDb } from "@/lib/firebase/admin";
import { CollectionError, markSellerCollected } from "@/lib/sellers/collection";

export const dynamic = "force-dynamic";

const bodySchema = z.object({ sellerId: z.string().min(1).max(200) });

/** Officer: confirm a seller's goods arrived at their own state's centre. */
export async function PATCH(request: Request, { params }: { params: Promise<{ orderId: string }> }) {
  const check = await verifyOfficerRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Choose the seller to collect." }, { status: 400 });

  const db = getAdminDb();
  if (!db) return NextResponse.json({ error: "Firebase is not configured." }, { status: 503 });
  const seller = await db.collection("sellers").doc(parsed.data.sellerId).get();
  if (seller.data()?.state !== check.state) {
    return NextResponse.json({ error: "This seller is not in your state." }, { status: 403 });
  }

  const { orderId } = await params;
  try {
    await markSellerCollected(orderId, parsed.data.sellerId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof CollectionError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[officer-collection]", error);
    return NextResponse.json({ error: "Could not confirm collection. Try again." }, { status: 500 });
  }
}
