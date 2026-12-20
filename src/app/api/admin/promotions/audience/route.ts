import { NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/firebase/require-admin";
import { audienceCount } from "@/lib/promotions/promotions";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const check = await verifyAdminRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });
  return NextResponse.json({ count: await audienceCount() });
}
