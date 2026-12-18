import { NextResponse } from "next/server";
import { getOrder, markOrderPaid } from "@/lib/checkout/payments";
import { isValidWebhookSignature, verifyTransaction } from "@/lib/paystack/client";
import { settlePayoutByReference } from "@/lib/payouts/payouts";

export const dynamic = "force-dynamic";

/**
 * Paystack webhook: a backup for payments that succeed after the buyer has left
 * the page. Requests must carry a valid signature from Paystack.
 */
export async function POST(request: Request) {
  const rawBody = await request.text();
  if (!isValidWebhookSignature(rawBody, request.headers.get("x-paystack-signature"))) {
    return NextResponse.json({ error: "Invalid signature." }, { status: 401 });
  }

  const event = JSON.parse(rawBody) as { event?: string; data?: { reference?: string } };
  if (event.event === "transfer.success" || event.event === "transfer.failed" || event.event === "transfer.reversed") {
    if (!event.data?.reference) return NextResponse.json({ received: true });
    try {
      // Settles from Paystack's own record of the transfer, not from the event body alone.
      await settlePayoutByReference(event.data.reference);
      return NextResponse.json({ received: true });
    } catch (error) {
      console.error("[paystack-webhook-transfer]", error);
      return NextResponse.json({ error: "Processing failed." }, { status: 500 });
    }
  }

  if (event.event !== "charge.success" || !event.data?.reference) {
    return NextResponse.json({ received: true });
  }

  try {
    const reference = event.data.reference;
    const order = await getOrder(reference.toLowerCase());
    if (!order) return NextResponse.json({ received: true });

    // Confirm with Paystack before marking paid, and check the amount.
    const transaction = await verifyTransaction(reference);
    if (
      transaction.status === "success" &&
      transaction.amount === order.totalKobo &&
      transaction.currency === "NGN"
    ) {
      await markOrderPaid(order.id, reference);
    }
    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("[paystack-webhook]", error);
    return NextResponse.json({ error: "Processing failed." }, { status: 500 });
  }
}
