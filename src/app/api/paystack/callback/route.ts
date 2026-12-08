import { NextResponse } from "next/server";
import { getOrder, markOrderPaid, releaseUnpaidOrder } from "@/lib/checkout/payments";
import { verifyTransaction } from "@/lib/paystack/client";

export const dynamic = "force-dynamic";

function siteBase(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || "http://ogobestboutique.com.ng").replace(/\/$/, "");
}

function redirectTo(path: string): NextResponse {
  return NextResponse.redirect(`${siteBase()}${path}`, 303);
}

/**
 * Paystack sends the buyer here after payment. The payment is confirmed by asking
 * Paystack directly, and the amount is checked against the stored order total.
 */
export async function GET(request: Request) {
  const reference = new URL(request.url).searchParams.get("reference") ?? "";
  const orderId = reference.toLowerCase();

  try {
    const order = orderId ? await getOrder(orderId) : null;
    if (!order) return redirectTo("/checkout?paystack=invalid");

    if (order.paymentStatus === "paid") {
      return redirectTo(`/checkout/payment-complete?code=${encodeURIComponent(order.orderCode)}`);
    }

    const transaction = await verifyTransaction(reference);
    const verified =
      transaction.status === "success" &&
      transaction.amount === order.totalKobo &&
      transaction.currency === "NGN";

    if (!verified) {
      if (transaction.status !== "success") {
        await releaseUnpaidOrder(order.id, `Paystack payment ${transaction.status}.`);
      }
      return redirectTo(`/checkout/payment-complete?code=${encodeURIComponent(order.orderCode)}&status=failed`);
    }

    await markOrderPaid(order.id, reference);
    return redirectTo(`/checkout/payment-complete?code=${encodeURIComponent(order.orderCode)}`);
  } catch (error) {
    console.error("[paystack-callback]", error);
    return redirectTo("/checkout?paystack=error");
  }
}
