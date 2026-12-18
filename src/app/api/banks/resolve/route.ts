import { NextResponse } from "next/server";
import { z } from "zod";
import { resolveBankAccount } from "@/lib/paystack/client";
import { verifyUserRequest } from "@/lib/firebase/require-user";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  bankCode: z.string().trim().min(1).max(20),
  accountNumber: z.string().trim().regex(/^\d{10}$/, "Account number must be exactly 10 digits."),
});

/**
 * Asks Paystack whose account a number is. The name is returned for the screen only; the
 * saved name is always resolved again on the server when the account is saved.
 */
export async function POST(request: Request) {
  const check = await verifyUserRequest(request, "partner");
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check the bank and account number." }, { status: 400 });
  }

  try {
    const resolved = await resolveBankAccount(parsed.data.accountNumber, parsed.data.bankCode);
    return NextResponse.json({ accountName: resolved.accountName });
  } catch {
    return NextResponse.json(
      { error: "We could not verify this account. Check the bank and account number." },
      { status: 400 },
    );
  }
}
