import { NextResponse } from "next/server";
import { verifyOfficerRequest } from "@/lib/firebase/require-officer";
import { getOfficerCentreData } from "@/lib/officers/centre-data";

export const dynamic = "force-dynamic";

/** Officer: this state's centre data only. */
export async function GET(request: Request) {
  const check = await verifyOfficerRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });
  try {
    return NextResponse.json(await getOfficerCentreData(check.state));
  } catch (error) {
    console.error("[officer-centre]", error);
    return NextResponse.json({ error: "Could not load the centre. Try again." }, { status: 500 });
  }
}
