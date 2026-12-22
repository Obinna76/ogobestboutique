import { NextResponse } from "next/server";
import { verifyUserRequest } from "@/lib/firebase/require-user";
import { createTransferRecipient, resolveBankAccount } from "@/lib/paystack/client";
import { createSellerApplication, getSellerById, updateSellerProfile } from "@/lib/sellers/sellers";
import {
  sellerApplicationSchema,
  sellerProfileSchema,
  sellerShopPhotoSchema,
  type SellerProfileInput,
  type SellerShopPhotoInput,
} from "@/lib/sellers/schema";
import { acceptSelfie } from "@/lib/business/selfie-server";
import { notifyAdminNewApplication, notifyApplicationReceived } from "@/lib/notifications/events";
import { getIntegrationReadiness } from "@/lib/utils/env";

export const dynamic = "force-dynamic";

/** The signed-in user's seller application, or null if they have not applied. */
export async function GET(request: Request) {
  const check = await verifyUserRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });

  const seller = await getSellerById(check.uid);
  return NextResponse.json({ seller });
}

/** The seller edits their own business name, address and WhatsApp number. */
export async function PATCH(request: Request) {
  const check = await verifyUserRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });
  const body = await request.json().catch(() => null);
  const profile = sellerProfileSchema.safeParse(body);
  const photo = sellerShopPhotoSchema.safeParse(body);
  const input: Partial<SellerProfileInput & SellerShopPhotoInput> | null = profile.success
    ? profile.data
    : photo.success
      ? photo.data
      : null;
  if (!input) {
    const message = (profile.success ? undefined : profile.error.issues[0]?.message) ?? "Check the form and try again.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
  if (input.shopFrontImage && !input.shopFrontImage.url.includes("/ogobest/sellers/")) {
    return NextResponse.json({ error: "Upload your shop photo first." }, { status: 400 });
  }
  try {
    const seller = await updateSellerProfile(check.uid, input);
    if (!seller) return NextResponse.json({ error: "You have not applied to sell yet." }, { status: 404 });
    return NextResponse.json({ seller });
  } catch (error) {
    console.error("[seller-profile]", error);
    return NextResponse.json({ error: "Could not save your details. Try again." }, { status: 500 });
  }
}

/** Submit a seller application. The account is checked with Paystack before saving. */
export async function POST(request: Request) {
  if (!getIntegrationReadiness().paystack) {
    return NextResponse.json({ error: "Payments are not configured yet." }, { status: 503 });
  }

  const check = await verifyUserRequest(request, "partner");
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });

  const existing = await getSellerById(check.uid);
  if (existing) {
    return NextResponse.json({ error: "You have already applied as a seller." }, { status: 409 });
  }

  const body = await request.json().catch(() => null);
  const parsed = sellerApplicationSchema.safeParse(body);
  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? "Check the form and try again.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
  const application = parsed.data;

  // Shop-front photos must come from our own seller upload folder.
  if (!application.shopFrontImage.url.includes("/ogobest/sellers/")) {
    return NextResponse.json({ error: "Upload your shop front photo first." }, { status: 400 });
  }

  let accountName: string;
  try {
    const resolved = await resolveBankAccount(application.accountNumber, application.bankCode);
    accountName = resolved.accountName;
  } catch {
    return NextResponse.json(
      { error: "We could not verify this bank account. Check the bank and account number." },
      { status: 400 },
    );
  }

  // Payouts go to this recipient, so it must exist before the application is saved.
  let recipientCode: string;
  try {
    recipientCode = await createTransferRecipient({
      accountName,
      accountNumber: application.accountNumber,
      bankCode: application.bankCode,
    });
  } catch (error) {
    console.error("[seller-recipient]", check.uid, error);
    return NextResponse.json(
      { error: "We could not set up payouts to this account. Check the details and try again." },
      { status: 400 },
    );
  }

  const accepted = await acceptSelfie(check.uid, application.selfie);
  if (!accepted.ok) return NextResponse.json({ error: accepted.error }, { status: 400 });
  const seller = await createSellerApplication({
    sellerId: check.uid,
    email: check.email,
    application,
    resolvedAccountName: accountName,
    recipientCode,
    selfie: accepted.selfie,
  });
  await notifyAdminNewApplication("seller", seller);
  await notifyApplicationReceived("seller", seller);
  return NextResponse.json({ seller }, { status: 201 });
}
