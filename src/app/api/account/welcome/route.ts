import { NextResponse } from "next/server";
import { verifyUserRequest } from "@/lib/firebase/require-user";
import { notifyCustomerWelcome } from "@/lib/notifications/events";

export const dynamic = "force-dynamic";

/** Called by the browser once a customer finishes sign-up. Sends their welcome email once. */
export async function POST(request: Request) {
  const check = await verifyUserRequest(request, "customer");
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });
  await notifyCustomerWelcome(check.uid, check.email ?? "");
  return NextResponse.json({ ok: true });
}
