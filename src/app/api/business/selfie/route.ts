import { NextResponse } from "next/server";
import { verifyUserRequest } from "@/lib/firebase/require-user";
import { selfieSubmitSchema } from "@/lib/business/selfie-schema";
import { acceptSelfie, attachSelfieToExisting, selfieStatus } from "@/lib/business/selfie-server";

export const dynamic = "force-dynamic";

/** Whether this business account still has to take its selfie. */
export async function GET(request: Request) {
  const check = await verifyUserRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });
  return NextResponse.json(await selfieStatus(check.uid));
}

/** Adds a selfie to a business account that was created before selfies were required. */
export async function POST(request: Request) {
  const check = await verifyUserRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });

  const parsed = selfieSubmitSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Take the selfie again." }, { status: 400 });
  }
  if (!(await selfieStatus(check.uid)).required) {
    return NextResponse.json({ error: "Nothing to verify on this account." }, { status: 400 });
  }

  const accepted = await acceptSelfie(check.uid, parsed.data);
  if (!accepted.ok) return NextResponse.json({ error: accepted.error }, { status: 400 });
  await attachSelfieToExisting(check.uid, accepted.selfie);
  return NextResponse.json({ ok: true });
}
