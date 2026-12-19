import { NextResponse } from "next/server";
import { verifyUserRequest } from "@/lib/firebase/require-user";
import { createOfficerApplication, getOfficerById, updateOfficerProfile } from "@/lib/officers/officers";
import { officerApplicationSchema, officerProfileSchema } from "@/lib/officers/schema";
import { acceptSelfie } from "@/lib/business/selfie-server";
import { notifyAdminNewApplication, notifyApplicationReceived } from "@/lib/notifications/events";

export const dynamic = "force-dynamic";

/** The signed-in user's collection officer application, or null. */
export async function GET(request: Request) {
  const check = await verifyUserRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });
  return NextResponse.json({ officer: await getOfficerById(check.uid) });
}

/** The officer edits their own name and WhatsApp number. */
export async function PATCH(request: Request) {
  const check = await verifyUserRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });
  const parsed = officerProfileSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check the form and try again." }, { status: 400 });
  }
  try {
    const officer = await updateOfficerProfile(check.uid, parsed.data);
    if (!officer) return NextResponse.json({ error: "You have not applied yet." }, { status: 404 });
    return NextResponse.json({ officer });
  } catch (error) {
    console.error("[officer-profile]", error);
    return NextResponse.json({ error: "Could not save your details. Try again." }, { status: 500 });
  }
}

/** Apply to run a state's collection centre. The admin approves it. */
export async function POST(request: Request) {
  const check = await verifyUserRequest(request, "partner");
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });

  if (await getOfficerById(check.uid)) {
    return NextResponse.json({ error: "You have already applied as a collection officer." }, { status: 409 });
  }
  const parsed = officerApplicationSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check the form and try again." }, { status: 400 });
  }
  try {
    const accepted = await acceptSelfie(check.uid, parsed.data.selfie);
    if (!accepted.ok) return NextResponse.json({ error: accepted.error }, { status: 400 });
    const officer = await createOfficerApplication({ uid: check.uid, email: check.email, application: parsed.data, selfie: accepted.selfie });
    await notifyAdminNewApplication("officer", officer);
    await notifyApplicationReceived("officer", officer);
    return NextResponse.json({ officer }, { status: 201 });
  } catch (error) {
    console.error("[officer-apply]", error);
    return NextResponse.json({ error: "Could not save your application. Try again." }, { status: 500 });
  }
}
