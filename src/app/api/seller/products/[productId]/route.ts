import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeApprovedSeller } from "@/lib/sellers/seller-auth";
import {
  setSellerProductPublished,
  setSellerVariantStock,
  SellerProductError,
  updateSellerProduct,
} from "@/lib/sellers/seller-products";

export const dynamic = "force-dynamic";

const patchSchema = z.union([
  z.object({ isPublished: z.boolean() }),
  z.object({ variantStock: z.object({ sku: z.string().min(1), stock: z.number() }) }),
]);

/** Edit one of the seller's products. Editing sends it back to review. */
export async function PUT(request: Request, { params }: { params: Promise<{ productId: string }> }) {
  const check = await authorizeApprovedSeller(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });
  const { productId } = await params;
  const body = await request.json().catch(() => null);
  try {
    const product = await updateSellerProduct(check.seller.id, productId, body);
    return NextResponse.json({ product });
  } catch (error) {
    if (error instanceof SellerProductError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    throw error;
  }
}

/** Hide/show an approved product, or change one variant's stock. */
export async function PATCH(request: Request, { params }: { params: Promise<{ productId: string }> }) {
  const check = await authorizeApprovedSeller(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });
  const { productId } = await params;
  const body = await request.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid update." }, { status: 400 });

  try {
    const data = parsed.data;
    const product =
      "isPublished" in data
        ? await setSellerProductPublished(check.seller.id, productId, data.isPublished)
        : await setSellerVariantStock(check.seller.id, productId, data.variantStock.sku, data.variantStock.stock);
    return NextResponse.json({ product });
  } catch (error) {
    if (error instanceof SellerProductError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    throw error;
  }
}
