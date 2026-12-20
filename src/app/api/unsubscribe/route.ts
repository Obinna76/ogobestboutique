import { NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase/admin";
import { setOptOut } from "@/lib/promotions/promotions";
import { verifyUnsubscribeToken } from "@/lib/promotions/unsubscribe";

export const dynamic = "force-dynamic";

/**
 * Stops (or restores) promotional email for one customer. Called by the unsubscribe page and by
 * mail clients' one-click header (POST, with the same query string). No login: the signed token is the proof.
 */
export async function POST(request: Request) {
  const url = new URL(request.url);
  const uid = url.searchParams.get("u") ?? "";
  const token = url.searchParams.get("t") ?? "";
  const resubscribe = url.searchParams.get("action") === "resubscribe";
  if (!uid || !verifyUnsubscribeToken(uid, token)) {
    return NextResponse.json({ error: "This link is not valid." }, { status: 400 });
  }
  const db = getAdminDb();
  const profile = db ? await db.collection("users").doc(uid).get() : null;
  const email = typeof profile?.get("email") === "string" ? (profile.get("email") as string) : "";
  await setOptOut(uid, email, !resubscribe);
  return NextResponse.json({ ok: true, subscribed: resubscribe });
}
