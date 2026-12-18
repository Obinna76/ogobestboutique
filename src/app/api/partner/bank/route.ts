import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyUserRequest } from "@/lib/firebase/require-user";
import { BankAccountError, saveBankAccount } from "@/lib/payouts/bank-account";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  bankCode: z.string().trim().min(1).max(20),
  accountNumber: z.string().trim().regex(/^\d{10}$/, "Account number must be exactly 10 digits."),
});

/** A seller or rider saves their payout account. Paystack checks the name; the browser cannot set it. */
export async function PUT(request: Request) {
  const check = await verifyUserRequest(request, "partner");
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check the bank and account number." }, { status: 400 });
  }

  try {
    const bank = await saveBankAccount(check.uid, parsed.data.bankCode, parsed.data.accountNumber);
    return NextResponse.json({ bank });
  } catch (error) {
    if (error instanceof BankAccountError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("[partner-bank]", error);
    return NextResponse.json({ error: "Could not save your account. Try again." }, { status: 500 });
  }
}
