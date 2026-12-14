import { NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/firebase/require-admin";
import { listRiders } from "@/lib/riders/riders";

export const dynamic = "force-dynamic";

/** Admin: every rider application and rider, with status. */
export async function GET(request: Request) {
  const check = await verifyAdminRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });
  return NextResponse.json({ riders: await listRiders() });
}
