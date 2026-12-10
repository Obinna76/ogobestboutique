import { NextResponse } from "next/server";
import { z } from "zod";
import { confirmReceivedByCustomer, OrderCompletionError } from "@/lib/sellers/order-completion";

export const dynamic = "force-dynamic";

const schema = z.object({
  orderCode: z.string().trim().min(3).max(40),
  phone: z.string().trim().min(7).max(20),
});

/** Customer confirms they received their order. Needs the order code and checkout phone. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter your order code and phone number." }, { status: 400 });
  }

  try {
    const order = await confirmReceivedByCustomer(parsed.data.orderCode, parsed.data.phone);
    return NextResponse.json({ completedAt: order.completedAt });
  } catch (error) {
    if (error instanceof OrderCompletionError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    throw error;
  }
}
