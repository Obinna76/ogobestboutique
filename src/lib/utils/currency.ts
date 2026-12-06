/**
 * Format an integer kobo amount as Nigerian Naira (e.g. 2500000 -> "₦25,000").
 */
export function formatNaira(kobo: number): string {
  const naira = Math.round(kobo / 100);
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(naira);
}

/**
 * Convert Naira amount to integer kobo to avoid floating-point drift.
 */
export function nairaToKobo(naira: number): number {
  return Math.round(naira * 100);
}

/**
 * Convert integer kobo back to whole Naira.
 */
export function koboToNaira(kobo: number): number {
  return Math.round(kobo / 100);
}
