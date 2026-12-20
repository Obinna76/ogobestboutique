import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/firebase/require-admin";
import { verifyUserRequest } from "@/lib/firebase/require-user";
import { authorizeApprovedSeller } from "@/lib/sellers/seller-auth";
import { SELFIE_FOLDER } from "@/lib/business/selfie-server";
import { getIntegrationReadiness } from "@/lib/utils/env";

export const dynamic = "force-dynamic";

const PRODUCT_FOLDER = "ogobest/products";
const SELLER_FOLDER = "ogobest/sellers";
const SELLER_PRODUCT_FOLDER = "ogobest/sellers/products";
const PROMOTION_FOLDER = "ogobest/promotions";

/**
 * Issues a signed Cloudinary upload signature. Product photos need an admin
 * (Firebase custom claim `admin: true`). Seller shop-front photos need any
 * signed-in user, and always go to the seller folder. The browser then uploads
 * directly to Cloudinary using this signature.
 */
export async function POST(request: Request) {
  const readiness = getIntegrationReadiness();
  if (!readiness.cloudinary) {
    return NextResponse.json({ error: "Cloudinary is not configured." }, { status: 503 });
  }

  const requested = new URL(request.url).searchParams.get("purpose");

  // Live selfie frames. Private (authenticated) and never in a public folder.
  if (requested === "selfie") {
    const check = await verifyUserRequest(request);
    if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });
    const name = new URL(request.url).searchParams.get("name") ?? "";
    if (!/^[0-9a-f-]{36}-[0-2]$/.test(name)) {
      return NextResponse.json({ error: "Invalid selfie frame." }, { status: 400 });
    }
    const publicId = `${SELFIE_FOLDER}/${name}`;
    const timestamp = Math.floor(Date.now() / 1000);
    const selfieParams = { public_id: publicId, timestamp, type: "authenticated" };
    const toSignSelfie = Object.keys(selfieParams)
      .sort()
      .map((key) => `${key}=${selfieParams[key as keyof typeof selfieParams]}`)
      .join("&");
    const selfieSignature = createHash("sha1").update(toSignSelfie + (process.env.CLOUDINARY_API_SECRET ?? "")).digest("hex");
    return NextResponse.json({
      cloudName: process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
      apiKey: process.env.CLOUDINARY_API_KEY,
      timestamp,
      publicId,
      type: "authenticated",
      signature: selfieSignature,
    });
  }

  let UPLOAD_FOLDER: string;
  if (requested === "seller") {
    const check = await verifyUserRequest(request);
    if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });
    UPLOAD_FOLDER = SELLER_FOLDER;
  } else if (requested === "seller-product") {
    const check = await authorizeApprovedSeller(request);
    if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });
    UPLOAD_FOLDER = SELLER_PRODUCT_FOLDER;
  } else if (requested === "promotion") {
    const check = await verifyAdminRequest(request);
    if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });
    UPLOAD_FOLDER = PROMOTION_FOLDER;
  } else {
    const check = await verifyAdminRequest(request);
    if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });
    UPLOAD_FOLDER = PRODUCT_FOLDER;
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
