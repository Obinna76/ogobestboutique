import { NextResponse } from "next/server";
import { z } from "zod";
import { CheckoutError, createOrder } from "@/lib/checkout/create-order";
import { releaseUnpaidOrder } from "@/lib/checkout/payments";
import { verifyUserRequest } from "@/lib/firebase/require-user";
import { initializeTransaction } from "@/lib/paystack/client";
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

function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || "http://ogobestboutique.com.ng").replace(/\/$/, "");
}

/**
 * Places an order. Prices and stock are checked on the server; the client's
 * totals are ignored. Card orders also return a Paystack payment link.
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

  // Guests can still check out. A signed-in buyer's order is linked to their account.
  const hasToken = Boolean(request.headers.get("authorization"));
  const user = hasToken ? await verifyUserRequest(request, "customer") : null;

  try {
    const order = await createOrder({ ...parsed.data, userId: user?.ok ? user.uid : undefined });
    if (order.paymentMethod !== "paystack") {
      return NextResponse.json({ order }, { status: 201 });
    }

    try {
      const transaction = await initializeTransaction(order, siteUrl());
      return NextResponse.json(
        { order, approveUrl: transaction.authorizationUrl },
        { status: 201 },
      );
    } catch (error) {
      // Paystack didn't start, so give the reserved stock back.
      console.error("[paystack-initialize]", error);
      await releaseUnpaidOrder(order.id, "Paystack could not start the payment.");
      return NextResponse.json(
        { error: "Card payment is unavailable right now. Please try again or choose bank transfer." },
        { status: 502 },
      );
    }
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
