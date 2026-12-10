import { NextResponse } from "next/server";
import { z } from "zod";
import { RefundError, submitRefundBankDetails } from "@/lib/sellers/refunds";

export const dynamic = "force-dynamic";

const schema = z.object({
  orderCode: z.string().trim().min(3).max(40),
  phone: z.string().trim().min(7).max(20),
  refundId: z.string().min(1).max(80),
  bankCode: z.string().trim().min(1).max(20),
  bankName: z.string().trim().min(1).max(120),
  accountNumber: z.string().trim().regex(/^\d{10}$/, "Account number must be exactly 10 digits."),
});

/** Customer sends the bank account for a refund. Needs the order code and checkout phone. */
export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check your details." }, { status: 400 });
  }
  try {
    const refund = await submitRefundBankDetails(parsed.data);
    return NextResponse.json({ refund });
  } catch (error) {
    if (error instanceof RefundError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    throw error;
  }
}
