/** Client-safe. The delivery fee rule, shared by the shop, cart, checkout and the server. */

/** Default fee when the goods come from the buyer's own state (₦2,500). */
export const DEFAULT_SAME_STATE_FEE_KOBO = 250_000;
/** Default fee when the goods come from another state (₦5,500). */
export const DEFAULT_OTHER_STATE_FEE_KOBO = 550_000;

export interface DeliveryDefaults {
  sameStateKobo: number;
  otherStateKobo: number;
}

export const FALLBACK_DEFAULTS: DeliveryDefaults = {
  sameStateKobo: DEFAULT_SAME_STATE_FEE_KOBO,
  otherStateKobo: DEFAULT_OTHER_STATE_FEE_KOBO,
};

/** Fee for one order. `sameState` means every item is sold from the buyer's state. */
export function deliveryFeeKobo(input: {
  sameState: boolean;
  destinationStateId: string;
  /** Admin's per-state override for other-state orders to this state. null/undefined = use default. */
  centerOverrides: Map<string, number | null>;
  defaults: DeliveryDefaults;
}): number {
  if (input.sameState) return input.defaults.sameStateKobo;
  return input.centerOverrides.get(input.destinationStateId) ?? input.defaults.otherStateKobo;
}
