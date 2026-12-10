import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeApprovedSeller } from "@/lib/sellers/seller-auth";
import { advanceSellerDelivery, SellerOrderError, SELLER_DELIVERY_STEPS } from "@/lib/sellers/seller-orders";

export const dynamic = "force-dynamic";

const deliverySchema = z.object({
  status: z.enum(SELLER_DELIVERY_STEPS as [string, ...string[]]),
  note: z.string().max(300).optional(),
});

/** Record a delivery step for this seller's share of the order. */
export async function POST(request: Request, { params }: { params: Promise<{ orderId: string }> }) {
  const check = await authorizeApprovedSeller(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });
  const { orderId } = await params;
  const body = await request.json().catch(() => null);
  const parsed = deliverySchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Choose a valid delivery step." }, { status: 400 });

  try {
    const order = await advanceSellerDelivery(
      check.seller.id,
      orderId,
      parsed.data.status as (typeof SELLER_DELIVERY_STEPS)[number],
      parsed.data.note,
    );
    return NextResponse.json({ order });
  } catch (error) {
    if (error instanceof SellerOrderError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    throw error;
  }
}
