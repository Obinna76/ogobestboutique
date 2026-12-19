import "server-only";
import { getAdminDb } from "@/lib/firebase/admin";
import { createTransferRecipient, listNigerianBanks, resolveBankAccount } from "@/lib/paystack/client";
import type { PayoutBankAccount } from "@/types/store";
import { toTitleCase } from "@/lib/utils/account-name";

export class BankAccountError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

/**
 * Saves a payout account for a seller or rider. The name is always the one Paystack returns for
 * this number; the browser never supplies it. A Paystack transfer recipient is created so payouts can go out.
 */
export async function saveBankAccount(
  uid: string,
  bankCode: string,
  accountNumber: string,
): Promise<PayoutBankAccount> {
  const db = getAdminDb();
  if (!db) throw new BankAccountError("Firebase is not configured.", 503);

  const sellerRef = db.collection("sellers").doc(uid);
  const riderRef = db.collection("riders").doc(uid);
  const [sellerSnap, riderSnap] = await Promise.all([sellerRef.get(), riderRef.get()]);
  const ref = sellerSnap.exists ? sellerRef : riderSnap.exists ? riderRef : null;
  if (!ref) throw new BankAccountError("Apply as a seller or rider first.", 404);
  const previous = (sellerSnap.exists ? sellerSnap.data()?.bank : riderSnap.data()?.bank) as PayoutBankAccount | undefined;

  let resolved: { accountName: string };
  try {
    resolved = await resolveBankAccount(accountNumber, bankCode);
  } catch {
    throw new BankAccountError("We could not verify this account. Check the bank and account number.", 400);
  }

  const bankName = (await listNigerianBanks()).find((b) => b.code === bankCode)?.name ?? "";
  const recipientCode = await createTransferRecipient({
    accountName: resolved.accountName,
    accountNumber,
    bankCode,
  });

  const now = new Date().toISOString();
  const changed = previous && previous.accountNumber !== accountNumber;
  const bank: PayoutBankAccount = {
    bankCode,
    bankName,
    accountNumber,
    accountName: resolved.accountName,
    recipientCode,
    verifiedAt: now,
    // A new account waits 24 hours before money is sent to it (set in the payouts module).
    changedAt: changed || !previous ? now : previous.changedAt,
  };
  // Riders have no name until their bank account is added, so the account name becomes their name.
  const riderWithoutName = !sellerSnap.exists && riderSnap.exists && !riderSnap.data()?.name;
  await ref.update({
    bank,
    updatedAt: now,
    ...(riderWithoutName ? { name: toTitleCase(resolved.accountName) } : {}),
  });
  return bank;
}
