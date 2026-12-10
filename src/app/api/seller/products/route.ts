import { NextResponse } from "next/server";
import { authorizeApprovedSeller } from "@/lib/sellers/seller-auth";
import { createSellerProduct, listSellerProducts, SellerProductError } from "@/lib/sellers/seller-products";

export const dynamic = "force-dynamic";

/** The signed-in seller's own products. */
export async function GET(request: Request) {
  const check = await authorizeApprovedSeller(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });
  const products = await listSellerProducts(check.seller.id);
  return NextResponse.json({ products });
}

/** Post a new product. It stays hidden until an admin approves it. */
export async function POST(request: Request) {
  const check = await authorizeApprovedSeller(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });
  const body = await request.json().catch(() => null);
  try {
    const product = await createSellerProduct(check.seller.id, body);
    return NextResponse.json({ product }, { status: 201 });
  } catch (error) {
    if (error instanceof SellerProductError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    throw error;
  }
}
