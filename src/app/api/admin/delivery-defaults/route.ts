import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyAdminRequest } from "@/lib/firebase/require-admin";
import { setDeliveryDefaults } from "@/lib/collection/centers";

export const dynamic = "force-dynamic";

const defaultsSchema = z.object({
  sameStateNaira: z.number().min(0).max(10_000_000),
  otherStateNaira: z.number().min(0).max(10_000_000),
});

/** Admin changes the default same-state and other-state delivery fees. */
export async function PATCH(request: Request) {
  const check = await verifyAdminRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });

  const parsed = defaultsSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter valid default fees in naira." }, { status: 400 });
  }

  try {
    await setDeliveryDefaults({
      sameStateKobo: Math.round(parsed.data.sameStateNaira * 100),
      otherStateKobo: Math.round(parsed.data.otherStateNaira * 100),
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[delivery-defaults]", error);
    return NextResponse.json({ error: "Could not save the default fees. Try again." }, { status: 500 });
  }
}
