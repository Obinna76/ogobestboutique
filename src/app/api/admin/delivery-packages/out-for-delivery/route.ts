import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyAdminRequest } from "@/lib/firebase/require-admin";
import { PackageError, markPackageOutForDelivery } from "@/lib/collection/dispatch";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  orderId: z.string().min(1),
  sellerId: z.string().min(1),
});

/** Admin: one package from an in-transit bucket is out for delivery to the buyer. */
export async function POST(request: Request) {
  const check = await verifyAdminRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request." }, { status: 400 });

  try {
    await markPackageOutForDelivery(parsed.data.orderId, parsed.data.sellerId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof PackageError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[package-out-for-delivery]", error);
    return NextResponse.json({ error: "Could not update this package. Try again." }, { status: 500 });
  }
}
