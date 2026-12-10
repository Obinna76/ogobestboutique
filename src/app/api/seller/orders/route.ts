import { NextResponse } from "next/server";
import { authorizeApprovedSeller } from "@/lib/sellers/seller-auth";
import { listSellerOrders } from "@/lib/sellers/seller-orders";

export const dynamic = "force-dynamic";

/** Orders containing the seller's items. Shows only the seller's share. */
export async function GET(request: Request) {
  const check = await authorizeApprovedSeller(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });
  const orders = await listSellerOrders(check.seller.id);
  return NextResponse.json({ orders });
}
