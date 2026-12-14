import type { Order } from "@/types/store";

/** Weekdays as JavaScript numbers: 0 = Sunday … 6 = Saturday. */
export const WEEKDAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;

const LAGOS_TZ = "Africa/Lagos";
const DAY_MS = 86_400_000;

/** Today's date in Lagos as YYYY-MM-DD. */
export function lagosDateKey(now: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: LAGOS_TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

function atNoon(key: string): Date {
  return new Date(`${key}T12:00:00Z`);
}

export function addDaysKey(key: string, days: number): string {
  const d = atNoon(key);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function weekdayOfKey(key: string): number {
  return atNoon(key).getUTCDay();
}

/** Whole days from one date to another. */
export function daysBetweenKeys(from: string, to: string): number {
  return Math.round((atNoon(to).getTime() - atNoon(from).getTime()) / DAY_MS);
}

/**
 * The first delivery date on or after `fromKey` (or strictly after, when `inclusive` is false).
 * Returns null when no delivery days are set.
 */
export function nextDeliveryKey(days: number[], fromKey: string, inclusive: boolean): string | null {
  if (days.length === 0) return null;
  for (let i = 0; i <= 7; i++) {
    if (i === 0 && !inclusive) continue;
    const key = addDaysKey(fromKey, i);
    if (days.includes(weekdayOfKey(key))) return key;
  }
  return null;
}

/** Clean up a stored weekday list: two or fewer valid, distinct, sorted weekdays. */
export function normaliseDeliveryDays(days: unknown): number[] {
  if (!Array.isArray(days)) return [];
  const valid = days.filter((d): d is number => Number.isInteger(d) && d >= 0 && d <= 6);
  return [...new Set(valid)].sort((a, b) => a - b);
}

/** What the buyer is told at checkout: days from today until the next delivery day for their state. */
export function buyerDaysUntilDelivery(days: number[], now: Date): { days: number; deliveryKey: string } | null {
  const today = lagosDateKey(now);
  const deliveryKey = nextDeliveryKey(days, today, false);
  if (!deliveryKey) return null;
  return { days: daysBetweenKeys(today, deliveryKey), deliveryKey };
}

/** A package waiting for its state's delivery bucket: collected, not yet dispatched, and not same-state. */
export function isWaitingForBucket(order: Order, sellerId: string): boolean {
  if (order.sameStateDelivery === true) return false;
  if (order.sellerDeliveries?.[sellerId]?.status !== "collected") return false;
  return !order.dispatchedBuckets?.[sellerId];
}

/**
 * The delivery date a waiting package travels on: the bucket it was collected for,
 * or the next delivery day after it if that day has already passed without dispatch.
 */
export function bucketKeyFor(order: Order, sellerId: string, days: number[], now: Date): string | null {
  const stored = order.sellerDeliveries?.[sellerId]?.bucketDate;
  const today = lagosDateKey(now);
  const from = stored && stored > today ? stored : today;
  return nextDeliveryKey(days, from, true);
}

/** Time a package went out for delivery: from its own bucket action, or the order's out-for-delivery tracking stage. */
export function outForDeliveryAt(order: Order, sellerId: string): string | null {
  const own = order.outForDelivery?.[sellerId];
  if (own) return own;
  if (order.trackingStatus !== "out_for_delivery") return null;
  const event = [...(order.trackingHistory ?? [])].reverse().find((e) => e.status === "out_for_delivery");
  return event?.timestamp ?? order.updatedAt;
}
