import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyAdminRequest } from "@/lib/firebase/require-admin";
import { setRiderStatus } from "@/lib/riders/riders";

export const dynamic = "force-dynamic";

const bodySchema = z.object({ status: z.enum(["approved", "rejected"]) });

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
    return NextResponse.json({ rider });
  } catch (error) {
    console.error("[rider-status]", error);
    return NextResponse.json({ error: "Could not update this rider." }, { status: 500 });
  }
}
