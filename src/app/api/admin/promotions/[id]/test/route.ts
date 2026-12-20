import { NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/firebase/require-admin";
import { getPromotion, sendPromotionTest } from "@/lib/promotions/promotions";

export const dynamic = "force-dynamic";

/** Sends a preview of the promotion to the admin's own inbox. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const check = await verifyAdminRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });
  const promotion = await getPromotion((await params).id);
  if (!promotion) return NextResponse.json({ error: "Promotion not found." }, { status: 404 });
  try {
    const sent = await sendPromotionTest(promotion, check.uid);
    if (!sent) return NextResponse.json({ error: "The test email could not be sent. Check the email settings." }, { status: 502 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Test failed." }, { status: 500 });
  }
}
