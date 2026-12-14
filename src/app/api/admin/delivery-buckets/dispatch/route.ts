import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyAdminRequest } from "@/lib/firebase/require-admin";
import { isNigerianStateId } from "@/lib/constants/nigeria-states";
import { DispatchError, dispatchBucket } from "@/lib/collection/dispatch";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  stateId: z.string().refine(isNigerianStateId, "Unknown state."),
  bucketDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid delivery day."),
});

/** Admin: the bucket for one delivery day goes to the transport company. */
export async function POST(request: Request) {
  const check = await verifyAdminRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid request." }, { status: 400 });
  }

  try {
    const result = await dispatchBucket(parsed.data.stateId, parsed.data.bucketDate);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof DispatchError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[delivery-bucket-dispatch]", error);
    return NextResponse.json({ error: "Could not send the bucket. Try again." }, { status: 500 });
  }
}
