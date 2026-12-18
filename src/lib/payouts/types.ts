/** Client-safe. Shared payout types and limits. All money is in kobo. */

export type PayoutType = "seller" | "rider";

export type PayoutStatus = "queued" | "held" | "no_bank" | "processing" | "paid" | "failed";

export interface Payout {
  id: string;
  type: PayoutType;
  /** Seller ID for seller payouts, rider ID for rider payouts. Also the payee's document ID. */
  payeeId: string;
  payeeName: string;
  orderId: string;
  orderCode: string;
  /** What the payee receives. */
  amountKobo: number;
  /** Paystack transfer fee taken from a seller's payout. Riders pay no fee; the store covers it. */
  feeKobo: number;
  status: PayoutStatus;
  /** Paystack transfer reference. Unique, so Paystack refuses a second transfer for the same payout. */
  reference: string;
  attempts: number;
  /** Why the payout is held, waiting for an account, or failed. */
  reason: string | null;
  /** Set by an admin. Lets a payout of ₦300,000 or more go out. */
  adminReleased: boolean;
  createdAt: string;
  updatedAt: string;
  paidAt?: string | null;
}

/** Payouts of this amount or more wait for an admin to release them. ₦300,000. */
export const MAX_AUTO_PAYOUT_KOBO = 30_000_000;

/** A new or changed bank account waits this long before any payout goes to it. */
export const BANK_CHANGE_HOLD_MS = 24 * 60 * 60 * 1000;

/** Statuses the daily job retries. */
export const RETRYABLE_STATUSES: PayoutStatus[] = ["queued", "held", "no_bank", "failed"];

export const PAYOUT_STATUS_LABEL: Record<PayoutStatus, string> = {
  queued: "Queued",
  held: "On hold",
  no_bank: "Waiting for account",
  processing: "Processing",
  paid: "Paid",
  failed: "Failed",
};
