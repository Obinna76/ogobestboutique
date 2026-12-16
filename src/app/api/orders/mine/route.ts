import { NextResponse } from "next/server";
import { listOrdersForUser } from "@/lib/checkout/lookup-order";
import { verifyUserRequest } from "@/lib/firebase/require-user";

export const dynamic = "force-dynamic";

/** Orders placed by the signed-in user. No order code or phone number needed. */
export async function GET(request: Request) {
  const user = await verifyUserRequest(request, "customer");
  if (!user.ok) {
    return NextResponse.json({ error: user.error }, { status: user.status });
  }

  try {
    const orders = await listOrdersForUser(user.uid);
    return NextResponse.json({ orders });
  } catch (error) {
    console.error("[my-orders]", error);
    return NextResponse.json({ error: "Could not load your orders. Try again." }, { status: 500 });
  }
}
