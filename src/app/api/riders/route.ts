import { NextResponse } from "next/server";
import { verifyUserRequest } from "@/lib/firebase/require-user";
import { createRiderApplication, getRiderById, updateRiderProfile } from "@/lib/riders/riders";
import { riderApplicationSchema, riderProfileSchema } from "@/lib/riders/schema";
import { acceptSelfie } from "@/lib/business/selfie-server";
import { notifyAdminNewApplication, notifyApplicationReceived } from "@/lib/notifications/events";

export const dynamic = "force-dynamic";

/** The signed-in user's rider application, or null. */
export async function GET(request: Request) {
  const check = await verifyUserRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });
  return NextResponse.json({ rider: await getRiderById(check.uid) });
}

/** The rider edits their own details. Name, WhatsApp, vehicle and plate only. */
export async function PATCH(request: Request) {
  const check = await verifyUserRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });
  const parsed = riderProfileSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check the form and try again." }, { status: 400 });
  }
  try {
    const rider = await updateRiderProfile(check.uid, parsed.data);
    if (!rider) return NextResponse.json({ error: "You have not applied to ride yet." }, { status: 404 });
    return NextResponse.json({ rider });
  } catch (error) {
    console.error("[rider-profile]", error);
    return NextResponse.json({ error: "Could not save your details. Try again." }, { status: 500 });
  }
}

/** Submit a rider application. It waits for the admin to approve it. */
export async function POST(request: Request) {
  const check = await verifyUserRequest(request, "partner");
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });

  if (await getRiderById(check.uid)) {
    return NextResponse.json({ error: "You have already applied to ride." }, { status: 409 });
  }
  const parsed = riderApplicationSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check the form and try again." }, { status: 400 });
  }
  try {
    const accepted = await acceptSelfie(check.uid, parsed.data.selfie);
    if (!accepted.ok) return NextResponse.json({ error: accepted.error }, { status: 400 });
    const rider = await createRiderApplication({ uid: check.uid, email: check.email, application: parsed.data, selfie: accepted.selfie });
    await notifyAdminNewApplication("rider", rider);
    await notifyApplicationReceived("rider", rider);
    return NextResponse.json({ rider }, { status: 201 });
  } catch (error) {
    console.error("[rider-apply]", error);
    return NextResponse.json({ error: "Could not save your application. Try again." }, { status: 500 });
  }
}
