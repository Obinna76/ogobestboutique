import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyAdminRequest } from "@/lib/firebase/require-admin";
import { isNigerianStateId } from "@/lib/constants/nigeria-states";
import { setCollectionCenterFee } from "@/lib/collection/centers";

export const dynamic = "force-dynamic";

const feeSchema = z.object({
  /** Naira. null clears the override so the default applies. */
  deliveryFeeNaira: z.number().min(0).max(10_000_000).nullable(),
});

/** Admin sets or clears the other-state delivery fee for one state. */
export async function PATCH(request: Request, { params }: { params: Promise<{ state: string }> }) {
  const check = await verifyAdminRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });

  const { state } = await params;
  if (!isNigerianStateId(state)) {
    return NextResponse.json({ error: "Unknown state." }, { status: 404 });
  }

  const parsed = feeSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter a valid delivery fee in naira." }, { status: 400 });
  }

  try {
    const naira = parsed.data.deliveryFeeNaira;
    await setCollectionCenterFee(state, naira === null ? null : Math.round(naira * 100));
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[collection-center-fee]", error);
    return NextResponse.json({ error: "Could not save the fee. Try again." }, { status: 500 });
  }
}
