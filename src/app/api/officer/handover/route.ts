import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyOfficerRequest } from "@/lib/firebase/require-officer";
import { isNigerianStateId } from "@/lib/constants/nigeria-states";
import { HandoverError, handBucketToRider } from "@/lib/collection/handover";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  destState: z.string().refine(isNigerianStateId, "Unknown state."),
  bucketDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid delivery day."),
  company: z.string().min(1, "Enter the transport company."),
  waybillNumber: z.string().optional(),
});

/**
 * Officer: hands a bucket from their own state's centre to the bus company.
 * The origin is always the officer's state, taken from the officer record.
 */
export async function POST(request: Request) {
  const check = await verifyOfficerRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid request." }, { status: 400 });
  }
  try {
    const handed = await handBucketToRider({ ...parsed.data, originStateId: check.state });
    return NextResponse.json({ handed });
  } catch (error) {
    if (error instanceof HandoverError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[officer-handover]", error);
    return NextResponse.json({ error: "Could not hand the bucket to the bus company. Try again." }, { status: 500 });
  }
}
