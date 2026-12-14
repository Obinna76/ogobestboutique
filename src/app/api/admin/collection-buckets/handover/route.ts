import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyAdminRequest } from "@/lib/firebase/require-admin";
import { isNigerianStateId } from "@/lib/constants/nigeria-states";
import { HandoverError, handBucketToRider } from "@/lib/collection/handover";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  originStateId: z.string().refine(isNigerianStateId, "Unknown state."),
  destState: z.string().refine(isNigerianStateId, "Unknown state."),
  bucketDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid delivery day."),
  company: z.string().min(1, "Enter the transport company."),
  riderId: z.string().min(1, "Choose a rider."),
  waybillNumber: z.string().optional(),
});

/** Admin at a collection centre: hands a bucket to a rider with the company and waybill. */
export async function POST(request: Request) {
  const check = await verifyAdminRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid request." }, { status: 400 });
  }
  try {
    const handed = await handBucketToRider(parsed.data);
    return NextResponse.json({ handed });
  } catch (error) {
    if (error instanceof HandoverError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[bucket-handover]", error);
    return NextResponse.json({ error: "Could not hand the bucket to the rider. Try again." }, { status: 500 });
  }
}
