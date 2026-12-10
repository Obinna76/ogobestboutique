import { NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/firebase/require-admin";
import { listSellers } from "@/lib/sellers/sellers";

export const dynamic = "force-dynamic";

/** All seller applications and accounts, newest first. Admin only. */
export async function GET(request: Request) {
  const check = await verifyAdminRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });

  const sellers = await listSellers();
  return NextResponse.json({ sellers });
}
