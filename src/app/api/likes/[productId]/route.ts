import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyUserRequest } from "@/lib/firebase/require-user";
import { LikeError, setProductLike } from "@/lib/likes/likes";

export const dynamic = "force-dynamic";

const bodySchema = z.object({ liked: z.boolean() });

/** Signed-in customers like or unlike a product. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ productId: string }> },
) {
  const check = await verifyUserRequest(request, "customer");
  if (!check.ok) {
    return NextResponse.json({ error: check.error }, { status: check.status });
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const { productId } = await params;
  try {
    const result = await setProductLike(check.uid, productId, parsed.data.liked);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof LikeError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("[likes] save failed", error);
    return NextResponse.json({ error: "Could not save your like." }, { status: 500 });
  }
}
