import { NextResponse } from "next/server";
import { verifyUserRequest } from "@/lib/firebase/require-user";
import { issueSelfieChallenge } from "@/lib/business/selfie-server";

export const dynamic = "force-dynamic";

/** Starts a live selfie check for the signed-in account. */
export async function POST(request: Request) {
  const check = await verifyUserRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });
  return NextResponse.json(await issueSelfieChallenge(check.uid));
}
