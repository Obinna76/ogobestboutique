import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyAdminRequest } from "@/lib/firebase/require-admin";
import { isNigerianStateId } from "@/lib/constants/nigeria-states";
import { setCollectionCenterDeliveryDays } from "@/lib/collection/centers";

export const dynamic = "force-dynamic";

const daysSchema = z.object({
  /** Exactly two distinct weekdays: 0 = Sunday … 6 = Saturday. */
  days: z
    .array(z.number().int().min(0).max(6))
    .length(2, "Choose exactly two delivery days.")
    .refine((days) => new Set(days).size === 2, "The two delivery days must be different."),
});

/** Admin sets the two weekdays deliveries reach one state. */
export async function PATCH(request: Request, { params }: { params: Promise<{ state: string }> }) {
  const check = await verifyAdminRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });

  const { state } = await params;
  if (!isNigerianStateId(state)) return NextResponse.json({ error: "Unknown state." }, { status: 404 });

  const parsed = daysSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid delivery days." }, { status: 400 });
  }

  try {
    await setCollectionCenterDeliveryDays(state, parsed.data.days);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[collection-center-days]", error);
    return NextResponse.json({ error: "Could not save the delivery days. Try again." }, { status: 500 });
  }
}
