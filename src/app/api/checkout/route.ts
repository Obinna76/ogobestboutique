import { NextResponse } from "next/server";
import { z } from "zod";
import { CheckoutError, createOrder } from "@/lib/checkout/create-order";
import { checkoutFormSchema } from "@/lib/validation/checkout";

export const dynamic = "force-dynamic";

const checkoutRequestSchema = z.object({
  form: checkoutFormSchema,
  items: z
    .array(
      z.object({
        productId: z.string().min(1).max(200),
        sku: z.string().min(1).max(100),
        quantity: z.number().int().min(1).max(20),
      }),
    )
    .min(1)
    .max(50),
});

/**
 * Places an order. Prices and stock are checked on the server; the client's
 * totals are ignored.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const parsed = checkoutRequestSchema.safeParse(body);
  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? "Please check your details.";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  try {
    const order = await createOrder(parsed.data);
    return NextResponse.json({ order }, { status: 201 });
  } catch (error) {
    if (error instanceof CheckoutError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("[checkout]", error);
    return NextResponse.json(
      { error: "Something went wrong placing your order. Please try again." },
      { status: 500 },
    );
  }
}
