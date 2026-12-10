import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyAdminRequest } from "@/lib/firebase/require-admin";
import { applyRefundAction, RefundError } from "@/lib/sellers/refunds";

export const dynamic = "force-dynamic";

const schema = z.object({ action: z.enum(["approve", "reject", "mark_refunded"]) });

/** Admin approves, rejects, or marks a refund as paid to the customer. */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ orderId: string; refundId: string }> },
) {
  const check = await verifyAdminRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Choose a valid action." }, { status: 400 });

  const { orderId, refundId } = await params;
  try {
    const refund = await applyRefundAction(orderId, refundId, parsed.data.action);
    return NextResponse.json({ refund });
  } catch (error) {
    if (error instanceof RefundError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    throw error;
  }
}
