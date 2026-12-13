import { NextResponse } from "next/server";
import { z } from "zod";
import { CheckoutError } from "@/lib/checkout/create-order";
import { deleteOrder } from "@/lib/checkout/delete-orders";
import { updateOrder } from "@/lib/checkout/update-order";
import { verifyAdminRequest } from "@/lib/firebase/require-admin";

export const dynamic = "force-dynamic";

/** Admin-only: delete one order. */
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ orderId: string }> },
) {
  const check = await verifyAdminRequest(request);
  if (!check.ok) {
    return NextResponse.json({ error: check.error }, { status: check.status });
  }

  const { orderId } = await params;
  try {
    await deleteOrder(orderId.toLowerCase());
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof CheckoutError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("[admin-order-delete]", error);
    return NextResponse.json({ error: "Could not delete the order." }, { status: 500 });
  }
}

const TRACKING_STATUSES = [
  "order_placed",
  "payment_confirmed",
  "packed",
  "dispatched",
  "in_transit",
  "out_for_delivery",
  "ready_for_pickup",
  "delivered",
  "picked_up",
  "cancelled",
] as const;

const PAYMENT_STATUSES = [
  "pending",
  "awaiting_transfer",
  "paid",
  "pay_on_pickup",
  "failed",
  "refunded",
] as const;

const carrierSchema = z
  .object({
    riderName: z.string().trim().max(100).optional(),
    riderPhone: z.string().trim().max(30).optional(),
    courierName: z.string().trim().max(100).optional(),
    waybillNumber: z.string().trim().max(100).optional(),
  });

const updateSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("payment"),
    paymentStatus: z.enum(PAYMENT_STATUSES),
  }),
  z.object({
    type: z.literal("handed_to_transport"),
    carrierInfo: carrierSchema,
    inTransitLocation: z.string().trim().min(1, "Enter where the goods are now.").max(200),
  }),
  z.object({
    type: z.literal("checkpoint"),
    status: z.enum(TRACKING_STATUSES),
    location: z.string().trim().min(1).max(200),
    note: z.string().trim().max(500).optional(),
    estimatedDelivery: z.string().trim().max(200).optional(),
    carrierInfo: z
      .object({
        riderName: z.string().trim().max(100).optional(),
        riderPhone: z.string().trim().max(30).optional(),
        courierName: z.string().trim().max(100).optional(),
        waybillNumber: z.string().trim().max(100).optional(),
      })
      .optional(),
  }),
]);

/** Admin-only: confirm payments or push tracking checkpoints. */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ orderId: string }> },
) {
  const check = await verifyAdminRequest(request);
  if (!check.ok) {
    return NextResponse.json({ error: check.error }, { status: check.status });
  }

  const { orderId } = await params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid update." },
      { status: 400 },
    );
  }

  try {
    const order = await updateOrder(orderId.toLowerCase(), parsed.data);
    return NextResponse.json({ order });
  } catch (error) {
    if (error instanceof CheckoutError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("[admin-order-update]", error);
    return NextResponse.json({ error: "Could not update the order." }, { status: 500 });
  }
}
