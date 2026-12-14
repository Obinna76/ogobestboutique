import { NextResponse } from "next/server";
import { verifyRiderRequest } from "@/lib/firebase/require-rider";
import { packagesForRider } from "@/lib/collection/handover";

export const dynamic = "force-dynamic";

/** Rider: the packages handed to them, with buyer details. */
export async function GET(request: Request) {
  const check = await verifyRiderRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });
  try {
    return NextResponse.json({ packages: await packagesForRider(check.uid) });
  } catch (error) {
    console.error("[rider-packages]", error);
    return NextResponse.json({ error: "Could not load your deliveries." }, { status: 500 });
  }
}
