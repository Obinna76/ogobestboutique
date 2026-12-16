/** The sections of the rider home. Each one opens its own page at /business/rider/list/{key}. */
export const RIDER_SECTION_KEYS = ["buckets-waiting", "singles-waiting", "my-buckets", "my-singles", "delivered"] as const;

export type RiderSectionKey = (typeof RIDER_SECTION_KEYS)[number];

export const RIDER_SECTION_TITLES: Record<RiderSectionKey, string> = {
  "buckets-waiting": "Buckets waiting for you",
  "singles-waiting": "Single deliveries waiting",
  "my-buckets": "Your buckets",
  "my-singles": "Your single deliveries",
  delivered: "Delivered",
};

export function isRiderSection(value: string): value is RiderSectionKey {
  return (RIDER_SECTION_KEYS as readonly string[]).includes(value);
}

export function riderSectionHref(key: RiderSectionKey): string {
  return `/business/rider/list/${key}`;
}
