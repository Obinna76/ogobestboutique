import { NextResponse } from "next/server";
import { verifyUserRequest } from "@/lib/firebase/require-user";
import { listApprovedShops } from "@/lib/sellers/shops";

export const dynamic = "force-dynamic";

/** The signed-in seller's shop link name (/seller/{slug}), or null if the shop is not live yet. */
export async function GET(request: Request) {
  const check = await verifyUserRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });

  const shops = await listApprovedShops();
  const shop = shops.find((s) => s.id === check.uid);
  return NextResponse.json({ slug: shop?.slug ?? null });
}
