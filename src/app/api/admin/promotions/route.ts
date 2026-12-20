import { NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/firebase/require-admin";
import { createPromotion, listPromotions } from "@/lib/promotions/promotions";
import { promotionSchema, toPromotionInput } from "@/lib/promotions/schema";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const check = await verifyAdminRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });
  return NextResponse.json({ promotions: await listPromotions() });
}

export async function POST(request: Request) {
  const check = await verifyAdminRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });
  const parsed = promotionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check the promotion details." }, { status: 400 });
  }
  const promotion = await createPromotion(toPromotionInput(parsed.data));
  return NextResponse.json({ promotion }, { status: 201 });
}
