import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { Order } from "@/types/store";

const API_BASE = "https://api.paystack.co";

function secretKey(): string {
  const key = process.env.PAYSTACK_SECRET_KEY;
  if (!key) throw new Error("PAYSTACK_SECRET_KEY is not set.");
  return key;
}

async function paystackFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${secretKey()}`,
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
    cache: "no-store",
  });
  const data = (await response.json()) as { status?: boolean; message?: string; data?: T };
  if (!response.ok || !data.status || !data.data) {
    throw new Error(`Paystack ${path} failed (${response.status}): ${data.message ?? ""}`);
  }
  return data.data;
}

export interface InitializedTransaction {
  authorizationUrl: string;
  reference: string;
}

/**
 * Starts a Paystack transaction. Amounts are in kobo, which matches how orders
 * are stored, so no conversion is needed. The order ID is the reference.
 */
export async function initializeTransaction(order: Order, siteUrl: string): Promise<InitializedTransaction> {
  if (!order.customer.email) throw new Error("Email is required for card payments.");
  const data = await paystackFetch<{ authorization_url: string; reference: string }>(
    "/transaction/initialize",
    {
      method: "POST",
      body: JSON.stringify({
        email: order.customer.email,
        amount: order.totalKobo,
        currency: "NGN",
        reference: order.id,
        callback_url: `${siteUrl}/api/paystack/callback`,
        metadata: { order_id: order.id, order_code: order.orderCode },
      }),
    },
  );
  return { authorizationUrl: data.authorization_url, reference: data.reference };
}

export interface VerifiedTransaction {
  status: string;
  reference: string;
  amount: number;
  currency: string;
}

/** Asks Paystack directly for the status of a transaction. Never trust redirect parameters alone. */
export async function verifyTransaction(reference: string): Promise<VerifiedTransaction> {
  const data = await paystackFetch<{ status: string; reference: string; amount: number; currency: string }>(
    `/transaction/verify/${encodeURIComponent(reference)}`,
  );
  return { status: data.status, reference: data.reference, amount: data.amount, currency: data.currency };
}

/** Checks the x-paystack-signature header: HMAC-SHA512 of the raw body with the secret key. */
export function isValidWebhookSignature(rawBody: string, signature: string | null): boolean {
  if (!signature) return false;
  const expected = createHmac("sha512", secretKey()).update(rawBody).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && timingSafeEqual(a, b);
}

export interface PaystackBank {
  name: string;
  code: string;
}

/** Nigerian banks that Paystack can pay out to. */
export async function listNigerianBanks(): Promise<PaystackBank[]> {
  const banks = await paystackFetch<PaystackBank[]>("/bank?country=nigeria&perPage=100");
  return banks.map((bank) => ({ name: bank.name, code: bank.code }));
}

export interface ResolvedBankAccount {
  accountName: string;
  accountNumber: string;
}

/** Creates a transfer recipient for a verified Nigerian account. Returns Paystack's recipient code. */
export async function createTransferRecipient(input: {
  accountName: string;
  accountNumber: string;
  bankCode: string;
}): Promise<string> {
  const data = await paystackFetch<{ recipient_code: string }>("/transferrecipient", {
    method: "POST",
    body: JSON.stringify({
      type: "nuban",
      name: input.accountName,
      account_number: input.accountNumber,
      bank_code: input.bankCode,
      currency: "NGN",
    }),
  });
  return data.recipient_code;
}

export interface InitiatedTransfer {
  transferCode: string;
  status: string;
}

/**
 * Starts a payout from the store's Paystack balance. Amount is in kobo. The reference must be unique,
 * so Paystack refuses a second transfer with the same reference. The final result comes by webhook.
 */
export async function initiateTransfer(input: {
  amountKobo: number;
  recipientCode: string;
  reference: string;
  reason: string;
}): Promise<InitiatedTransfer> {
  const data = await paystackFetch<{ transfer_code: string; status: string }>("/transfer", {
    method: "POST",
    body: JSON.stringify({
      source: "balance",
      amount: input.amountKobo,
      recipient: input.recipientCode,
      reference: input.reference,
      reason: input.reason,
    }),
  });
  return { transferCode: data.transfer_code, status: data.status };
}

/** Asks Paystack for the current status of a transfer by our reference. */
export async function verifyTransfer(reference: string): Promise<{ status: string; reference: string; amount: number }> {
  const data = await paystackFetch<{ status: string; reference: string; amount: number }>(
    `/transfer/verify/${encodeURIComponent(reference)}`,
  );
  return { status: data.status, reference: data.reference, amount: data.amount };
}

/** Asks Paystack whether an account exists and returns the holder's name. */
export async function resolveBankAccount(accountNumber: string, bankCode: string): Promise<ResolvedBankAccount> {
  const params = new URLSearchParams({ account_number: accountNumber, bank_code: bankCode });
  const data = await paystackFetch<{ account_name: string; account_number: string }>(
    `/bank/resolve?${params.toString()}`,
  );
  return { accountName: data.account_name, accountNumber: data.account_number };
}
