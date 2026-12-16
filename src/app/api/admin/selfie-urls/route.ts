import { NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/firebase/require-admin";
import { SELFIE_FOLDER, selfieImageUrls } from "@/lib/business/selfie-server";

export const dynamic = "force-dynamic";

/** Admin only: signed links to a business applicant's private selfie frames. */
export async function POST(request: Request) {
  const check = await verifyAdminRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });

  const body = (await request.json().catch(() => null)) as { publicIds?: unknown } | null;
  const ids = Array.isArray(body?.publicIds) ? body.publicIds : [];
  const valid = ids.every((id) => typeof id === "string" && id.startsWith(`${SELFIE_FOLDER}/`));
  if (!valid || ids.length === 0 || ids.length > 10) {
    return NextResponse.json({ error: "Invalid selfie frames." }, { status: 400 });
  }
  return NextResponse.json({ urls: selfieImageUrls(ids as string[]) });
}
