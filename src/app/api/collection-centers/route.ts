import { NextResponse } from "next/server";
import { getDeliveryTable } from "@/lib/collection/centers";

export const dynamic = "force-dynamic";

/** Public: the default fees and each state's other-state override. */
export async function GET() {
  try {
    const table = await getDeliveryTable();
    return NextResponse.json(table);
  } catch (error) {
    console.error("[collection-centers]", error);
    return NextResponse.json({ error: "Could not load delivery fees. Try again." }, { status: 500 });
  }
}
