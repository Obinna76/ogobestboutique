/** Client-safe. Pure payout arithmetic. All money is in kobo. */

/**
 * Paystack's Nigerian transfer fee, by the amount sent:
 * ₦10 up to ₦5,000, ₦25 up to ₦50,000, ₦50 above that.
 */
export function transferFeeKobo(amountKobo: number): number {
  if (amountKobo <= 500_000) return 1_000;
  if (amountKobo <= 5_000_000) return 2_500;
  return 5_000;
}

/**
 * A seller's payout for their items. `netKobo` is already the price minus commission (the
 * delivery fee is never part of it). The Paystack transfer fee is taken from the seller.
 */
export function sellerPayoutKobo(netKobo: number): { amountKobo: number; feeKobo: number } {
  if (netKobo <= 0) return { amountKobo: 0, feeKobo: 0 };
  const feeKobo = transferFeeKobo(netKobo);
  return { amountKobo: Math.max(0, netKobo - feeKobo), feeKobo };
}

/**
 * Splits an order's delivery fee between the riders who collected it, in the order they accepted.
 * - One rider: that rider gets the whole fee.
 * - Two or more: the first rider gets 6/11 and the last gets 5/11 (₦3,000 and ₦2,500 on ₦5,500).
 *   Riders in between get nothing. The shares always add up to the fee.
 * Returns one amount per rider, in the same order.
 */
export function splitDeliveryFee(feeKobo: number, riderCount: number): number[] {
  if (riderCount <= 0 || feeKobo <= 0) return Array.from({ length: Math.max(riderCount, 0) }, () => 0);
  if (riderCount === 1) return [feeKobo];
  const first = Math.round((feeKobo * 6) / 11);
  const last = feeKobo - first;
  return Array.from({ length: riderCount }, (_, index) => {
    if (index === 0) return first;
    if (index === riderCount - 1) return last;
    return 0;
  });
}
