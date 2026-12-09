import { NextResponse } from "next/server";
import { CheckoutError } from "@/lib/checkout/create-order";
import { deleteAllOrders } from "@/lib/checkout/delete-orders";
import { verifyAdminRequest } from "@/lib/firebase/require-admin";

export const dynamic = "force-dynamic";

/** Admin-only: delete every order. */
export async function DELETE(request: Request) {
  const check = await verifyAdminRequest(request);
  if (!check.ok) {
    return NextResponse.json({ error: check.error }, { status: check.status });
  }

  try {
    const removed = await deleteAllOrders();
    return NextResponse.json({ removed });
  } catch (error) {
    if (error instanceof CheckoutError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("[admin-orders-clear]", error);
    return NextResponse.json({ error: "Could not clear the orders." }, { status: 500 });
  }
}
