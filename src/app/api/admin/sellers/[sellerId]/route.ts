import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyAdminRequest } from "@/lib/firebase/require-admin";
import { setSellerStatus } from "@/lib/sellers/sellers";

export const dynamic = "force-dynamic";

const statusSchema = z.object({
  status: z.enum(["approved", "rejected", "suspended", "pending"]),
});

/** Approve, reject, suspend or reopen a seller. Admin only. */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ sellerId: string }> },
) {
  const check = await verifyAdminRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });

  const body = await request.json().catch(() => null);
  const parsed = statusSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Choose a valid status." }, { status: 400 });
  }

  const { sellerId } = await params;
  const seller = await setSellerStatus(sellerId, parsed.data.status);
  if (!seller) return NextResponse.json({ error: "Seller not found." }, { status: 404 });
  return NextResponse.json({ seller });
}
