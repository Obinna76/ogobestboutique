import { NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/firebase/require-admin";
import { deletePromotion, getPromotion, PromotionLockedError, updatePromotion } from "@/lib/promotions/promotions";
import { promotionSchema, toPromotionInput } from "@/lib/promotions/schema";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Params) {
  const check = await verifyAdminRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });
  const promotion = await getPromotion((await params).id);
  if (!promotion) return NextResponse.json({ error: "Promotion not found." }, { status: 404 });
  return NextResponse.json({ promotion });
}

export async function PUT(request: Request, { params }: Params) {
  const check = await verifyAdminRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });
  const parsed = promotionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check the promotion details." }, { status: 400 });
  }
  try {
    const promotion = await updatePromotion((await params).id, toPromotionInput(parsed.data));
    if (!promotion) return NextResponse.json({ error: "Promotion not found." }, { status: 404 });
    return NextResponse.json({ promotion });
  } catch (error) {
    if (error instanceof PromotionLockedError) return NextResponse.json({ error: error.message }, { status: 409 });
    throw error;
  }
}

export async function DELETE(request: Request, { params }: Params) {
  const check = await verifyAdminRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });
  const result = await deletePromotion((await params).id);
  if (result === "missing") return NextResponse.json({ error: "Promotion not found." }, { status: 404 });
  if (result === "locked") return NextResponse.json({ error: "Sent promotions cannot be deleted." }, { status: 409 });
  return NextResponse.json({ ok: true });
}
