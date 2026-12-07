import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/firebase/require-admin";
import { getIntegrationReadiness } from "@/lib/utils/env";

export const dynamic = "force-dynamic";

const UPLOAD_FOLDER = "ogobest/products";

/**
 * Issues a signed Cloudinary upload signature. Only admins (Firebase custom
 * claim `admin: true`) can request one. The browser then uploads directly to
 * Cloudinary using this signature.
 */
export async function POST(request: Request) {
  const readiness = getIntegrationReadiness();
  if (!readiness.cloudinary) {
    return NextResponse.json({ error: "Cloudinary is not configured." }, { status: 503 });
  }

  const check = await verifyAdminRequest(request);
  if (!check.ok) {
    return NextResponse.json({ error: check.error }, { status: check.status });
  }

  const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME!;
  const apiKey = process.env.CLOUDINARY_API_KEY!;
  const apiSecret = process.env.CLOUDINARY_API_SECRET!;
  const timestamp = Math.floor(Date.now() / 1000);

  // Cloudinary signature: sort params alphabetically, join as key=value&...,
  // append the API secret, then SHA-1 the result.
  const paramsToSign: Record<string, string | number> = {
    folder: UPLOAD_FOLDER,
    timestamp,
  };
  const toSign = Object.keys(paramsToSign)
    .sort()
    .map((key) => `${key}=${paramsToSign[key]}`)
    .join("&");
  const signature = createHash("sha1").update(toSign + apiSecret).digest("hex");

  return NextResponse.json({
    cloudName,
    apiKey,
    timestamp,
    folder: UPLOAD_FOLDER,
    signature,
  });
}
