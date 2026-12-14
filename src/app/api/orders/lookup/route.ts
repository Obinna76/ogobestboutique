import { NextResponse } from "next/server";
import { z } from "zod";
import { findOrderByCodeAndPhone, withoutHandovers } from "@/lib/checkout/lookup-order";

export const dynamic = "force-dynamic";

const lookupSchema = z.object({
  orderCode: z.string().trim().min(3).max(40),
  phone: z.string().trim().min(7).max(20),
});

/** Public order lookup: order code + checkout phone number. */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const parsed = lookupSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter your order code and phone number." }, { status: 400 });
  }

  try {
    const order = await findOrderByCodeAndPhone(parsed.data.orderCode, parsed.data.phone);
    if (!order) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }
    return NextResponse.json({ order: withoutHandovers(order) });
  } catch (error) {
    console.error("[order-lookup]", error);
    return NextResponse.json({ error: "Could not look up your order. Try again." }, { status: 500 });
  }
}
