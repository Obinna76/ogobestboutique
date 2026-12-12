import { NextResponse } from "next/server";
import { z } from "zod";
import { isNigerianStateId } from "@/lib/constants/nigeria-states";
import { verifyAdminRequest } from "@/lib/firebase/require-admin";
import { setSellerState } from "@/lib/sellers/sellers";

export const dynamic = "force-dynamic";

const stateSchema = z.object({
  state: z.string().refine(isNigerianStateId, "Choose a valid state."),
});

/** Admin only: change the state a seller (and their products) are based in. */
export async function PATCH(request: Request, { params }: { params: Promise<{ sellerId: string }> }) {
  const check = await verifyAdminRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });

  const parsed = stateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Choose a valid state." }, { status: 400 });
  }

  const { sellerId } = await params;
  try {
    const seller = await setSellerState(sellerId, parsed.data.state);
    if (!seller) return NextResponse.json({ error: "Seller not found." }, { status: 404 });
    return NextResponse.json({ seller });
  } catch (error) {
    console.error("[seller-state]", error);
    return NextResponse.json({ error: "Could not update the state. Try again." }, { status: 500 });
  }
}
