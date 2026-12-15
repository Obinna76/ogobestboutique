import { NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/firebase/require-admin";
import { listOfficers } from "@/lib/officers/officers";

export const dynamic = "force-dynamic";

/** Admin: every collection officer application. */
export async function GET(request: Request) {
  const check = await verifyAdminRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });
  return NextResponse.json({ officers: await listOfficers() });
}
