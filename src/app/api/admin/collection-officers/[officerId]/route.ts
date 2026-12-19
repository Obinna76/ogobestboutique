import { NextResponse } from "next/server";
import { SelfieRequiredError } from "@/lib/business/selfie-server";
import { z } from "zod";
import { verifyAdminRequest } from "@/lib/firebase/require-admin";
import { setOfficerStatus } from "@/lib/officers/officers";
import { deleteOfficerRecord } from "@/lib/admin/delete-workers";
import { notifyApplicationDecision } from "@/lib/notifications/events";

export const dynamic = "force-dynamic";

const bodySchema = z.object({ status: z.enum(["approved", "rejected"]) });

/** Admin: delete a collection officer record and their officer access. */
export async function DELETE(request: Request, { params }: { params: Promise<{ officerId: string }> }) {
  const check = await verifyAdminRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });
  const { officerId } = await params;
  try {
    if (!(await deleteOfficerRecord(officerId))) return NextResponse.json({ error: "Officer not found." }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[officer-delete]", error);
    return NextResponse.json({ error: "Could not delete this officer." }, { status: 500 });
  }
}

/** Admin: approve or reject a collection officer application. */
export async function PATCH(request: Request, { params }: { params: Promise<{ officerId: string }> }) {
  const check = await verifyAdminRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });
  const { officerId } = await params;
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Choose approved or rejected." }, { status: 400 });
  try {
    const officer = await setOfficerStatus(officerId, parsed.data.status);
    if (!officer) return NextResponse.json({ error: "Officer not found." }, { status: 404 });
    await notifyApplicationDecision("officer", officer, parsed.data.status === "approved");
    return NextResponse.json({ officer });
  } catch (error) {
    if (error instanceof SelfieRequiredError) return NextResponse.json({ error: error.message }, { status: 409 });
    console.error("[officer-status]", error);
    return NextResponse.json({ error: "Could not update this officer." }, { status: 500 });
  }
}
