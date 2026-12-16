import { NextResponse } from "next/server";
import { verifyUserRequest } from "@/lib/firebase/require-user";
import { LikeError, getLikedProducts } from "@/lib/likes/likes";

export const dynamic = "force-dynamic";

/** Signed-in customer: the products they have liked. */
export async function GET(request: Request) {
  const check = await verifyUserRequest(request, "customer");
  if (!check.ok) {
    return NextResponse.json({ error: check.error }, { status: check.status });
  }

  try {
    const products = await getLikedProducts(check.uid);
    return NextResponse.json({ products });
  } catch (error) {
    if (error instanceof LikeError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("[likes] list failed", error);
    return NextResponse.json({ error: "Could not load your likes." }, { status: 500 });
  }
}
