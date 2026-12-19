import { NextResponse } from "next/server";
import { SelfieRequiredError } from "@/lib/business/selfie-server";
import { z } from "zod";
import { verifyAdminRequest } from "@/lib/firebase/require-admin";
import { setSellerStatus } from "@/lib/sellers/sellers";
import { deleteSellerRecord } from "@/lib/admin/delete-workers";
import { notifyApplicationDecision } from "@/lib/notifications/events";

export const dynamic = "force-dynamic";

const statusSchema = z.object({
  status: z.enum(["approved", "rejected", "suspended", "pending"]),
});

/** Admin: delete a seller and their products. Refused when the seller is on any order. */
export async function DELETE(request: Request, { params }: { params: Promise<{ sellerId: string }> }) {
  const check = await verifyAdminRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });
  const { sellerId } = await params;
  try {
    const result = await deleteSellerRecord(sellerId);
    if (result === "not_found") return NextResponse.json({ error: "Seller not found." }, { status: 404 });
    if (result === "has_orders") {
      return NextResponse.json(
        { error: "This seller has orders, so their record must stay. Suspend them instead." },
        { status: 409 },
      );
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[seller-delete]", error);
    return NextResponse.json({ error: "Could not delete this seller." }, { status: 500 });
  }
}

/** Approve, reject, suspend or reopen a seller. Admin only. */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ sellerId: string }> },
) {
  const check = await verifyAdminRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });

  const body = await request.json().catch(() => null);
  const parsed = statusSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Choose a valid status." }, { status: 400 });
  }

  const { sellerId } = await params;
  let seller: Awaited<ReturnType<typeof setSellerStatus>>;
  try {
    seller = await setSellerStatus(sellerId, parsed.data.status);
  } catch (error) {
    if (error instanceof SelfieRequiredError) return NextResponse.json({ error: error.message }, { status: 409 });
    throw error;
  }
  if (!seller) return NextResponse.json({ error: "Seller not found." }, { status: 404 });
  if (parsed.data.status === "approved" || parsed.data.status === "rejected") {
    await notifyApplicationDecision("seller", seller, parsed.data.status === "approved");
  }
  return NextResponse.json({ seller });
}
