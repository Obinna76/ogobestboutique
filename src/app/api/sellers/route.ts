import { NextResponse } from "next/server";
import { verifyUserRequest } from "@/lib/firebase/require-user";
import { resolveBankAccount } from "@/lib/paystack/client";
import { createSellerApplication, getSellerById } from "@/lib/sellers/sellers";
import { sellerApplicationSchema } from "@/lib/sellers/schema";
import { getIntegrationReadiness } from "@/lib/utils/env";

export const dynamic = "force-dynamic";

/** The signed-in user's seller application, or null if they have not applied. */
export async function GET(request: Request) {
  const check = await verifyUserRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });

  const seller = await getSellerById(check.uid);
  return NextResponse.json({ seller });
}

/** Submit a seller application. The account is checked with Paystack before saving. */
export async function POST(request: Request) {
  if (!getIntegrationReadiness().paystack) {
    return NextResponse.json({ error: "Payments are not configured yet." }, { status: 503 });
  }

  const check = await verifyUserRequest(request);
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

  const seller = await createSellerApplication({
    sellerId: check.uid,
    email: check.email,
    application,
    resolvedAccountName: accountName,
  });
  return NextResponse.json({ seller }, { status: 201 });
}
