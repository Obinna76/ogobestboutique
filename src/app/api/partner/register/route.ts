import { NextResponse } from "next/server";
import { createPartnerAccount } from "@/lib/partner/partner-accounts";

export const dynamic = "force-dynamic";

/** Creates a partner account. The client then signs in with the same email and password. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { name?: unknown; email?: unknown; password?: unknown } | null;
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";

  // The name is set later, in the business account details. Only a name sent here is kept.
  if (name && name.length < 2) return NextResponse.json({ error: "Enter a valid name." }, { status: 400 });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }
  if (password.length < 6) {
    return NextResponse.json({ error: "Password must be at least 6 characters." }, { status: 400 });
  }

  try {
    const uid = await createPartnerAccount({ name: name || undefined, email, password });
    return NextResponse.json({ uid }, { status: 201 });
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code === "auth/email-already-exists") {
      return NextResponse.json(
        { error: "An account already uses this email. A registered business needs its own email." },
        { status: 409 },
      );
    }
    if (code === "auth/invalid-email") {
      return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
    }
    console.error("[partner-register]", error);
    return NextResponse.json({ error: "Could not register your business. Try again." }, { status: 500 });
  }
}
