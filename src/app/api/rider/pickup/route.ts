import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyRiderRequest } from "@/lib/firebase/require-rider";
import { HandoverError, pickUpBucket } from "@/lib/collection/handover";
import { isNigerianStateId } from "@/lib/constants/nigeria-states";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  destState: z.string().refine(isNigerianStateId, "Unknown state."),
  bucketDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid delivery day."),
});

/** Rider: picked up the bucket from the collection centre. Packages become In transit for buyers. */
export async function POST(request: Request) {
  const check = await verifyRiderRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  try {
    return NextResponse.json({ picked: await pickUpBucket(check.uid, parsed.data.destState, parsed.data.bucketDate) });
  } catch (error) {
    if (error instanceof HandoverError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[rider-pickup]", error);
    return NextResponse.json({ error: "Could not record pickup. Try again." }, { status: 500 });
  }
}
