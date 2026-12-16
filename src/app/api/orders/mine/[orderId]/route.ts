import { NextResponse } from "next/server";
import { findOrderForUser, withoutHandovers } from "@/lib/checkout/lookup-order";
import { verifyUserRequest } from "@/lib/firebase/require-user";

export const dynamic = "force-dynamic";

/** One order that belongs to the signed-in user. */
export async function GET(request: Request, { params }: { params: Promise<{ orderId: string }> }) {
  const user = await verifyUserRequest(request, "customer");
  if (!user.ok) {
    return NextResponse.json({ error: user.error }, { status: user.status });
  }

  const { orderId } = await params;
  try {
    const order = await findOrderForUser(orderId, user.uid);
    if (!order) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }
    return NextResponse.json({ order: withoutHandovers(order) });
  } catch (error) {
    console.error("[my-order]", error);
    return NextResponse.json({ error: "Could not load this order. Try again." }, { status: 500 });
  }
}
