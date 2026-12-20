import { NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/firebase/require-admin";
import { PromotionLockedError, setPostPublished } from "@/lib/promotions/promotions";

export const dynamic = "force-dynamic";

/** Admin: publish or unpublish a post. Posts are shown on the storefront and never emailed. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const check = await verifyAdminRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });
  const body = (await request.json().catch(() => null)) as { published?: unknown } | null;
  if (typeof body?.published !== "boolean") {
    return NextResponse.json({ error: "Say whether to publish or unpublish." }, { status: 400 });
  }
  try {
    const promotion = await setPostPublished((await params).id, body.published);
    if (!promotion) return NextResponse.json({ error: "Promotion not found." }, { status: 404 });
    return NextResponse.json({ promotion });
  } catch (error) {
    if (error instanceof PromotionLockedError) return NextResponse.json({ error: error.message }, { status: 409 });
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not update." }, { status: 400 });
  }
}
