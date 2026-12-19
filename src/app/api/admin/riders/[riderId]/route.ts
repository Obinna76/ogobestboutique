import { NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { SelfieRequiredError } from "@/lib/business/selfie-server";
import { z } from "zod";
import { verifyAdminRequest } from "@/lib/firebase/require-admin";
import { notifyApplicationDecision, notifyRiderApproved } from "@/lib/notifications/events";
import { setRiderStatus } from "@/lib/riders/riders";
import { deleteRiderRecord } from "@/lib/admin/delete-workers";

export const dynamic = "force-dynamic";

const bodySchema = z.object({ status: z.enum(["approved", "rejected"]) });

/** Admin: delete a rider record and their rider access. */
export async function DELETE(request: Request, { params }: { params: Promise<{ riderId: string }> }) {
  const check = await verifyAdminRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });
  const { riderId } = await params;
  try {
    if (!(await deleteRiderRecord(riderId))) return NextResponse.json({ error: "Rider not found." }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[rider-delete]", error);
    return NextResponse.json({ error: "Could not delete this rider." }, { status: 500 });
  }
}

/** Admin: approve or reject a rider application. */
export async function PATCH(request: Request, { params }: { params: Promise<{ riderId: string }> }) {
  const check = await verifyAdminRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });
  const { riderId } = await params;
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Choose approved or rejected." }, { status: 400 });
  try {
    const rider = await setRiderStatus(riderId, parsed.data.status);
    if (!rider) return NextResponse.json({ error: "Rider not found." }, { status: 404 });
    if (parsed.data.status === "approved") await notifyRiderApproved(rider);
    else if (parsed.data.status === "rejected") await notifyApplicationDecision("rider", rider, false);
    metric("riders.status_updated", 1, { outcome: "success", status: parsed.data.status });
    return NextResponse.json({ rider });
  } catch (error) {
    if (error instanceof SelfieRequiredError) return NextResponse.json({ error: error.message }, { status: 409 });
    metric("riders.status_updated", 1, { outcome: "error", status: parsed.data.status });
    console.error("[rider-status]", error);
    return NextResponse.json({ error: "Could not update this rider." }, { status: 500 });
  }
}
