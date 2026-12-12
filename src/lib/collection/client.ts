"use client";

import { useEffect, useState } from "react";
import type { DeliveryTableView } from "@/lib/collection/centers";
import { deliveryFeeKobo } from "@/lib/collection/fees";

let cached: Promise<DeliveryTableView> | null = null;

/** Loads the default fees and state overrides once per page visit. */
export function loadDeliveryTable(): Promise<DeliveryTableView> {
  if (!cached) {
    cached = fetch("/api/collection-centers")
      .then(async (res) => {
        const data = (await res.json()) as Partial<DeliveryTableView> & { error?: string };
        if (!res.ok || !data.centers || !data.defaults) throw new Error(data.error ?? "Could not load delivery fees.");
        return { centers: data.centers, defaults: data.defaults };
      })
      .catch((error: unknown) => {
        cached = null;
        throw error;
      });
  }
  return cached;
}

export function useDeliveryTable(): DeliveryTableView | null {
  const [table, setTable] = useState<DeliveryTableView | null>(null);
  useEffect(() => {
    let cancelled = false;
    loadDeliveryTable()
      .then((value) => {
        if (!cancelled) setTable(value);
      })
      .catch(() => {
        // Fees are optional on cards and in the cart; checkout uses the server's figure.
      });
    return () => {
      cancelled = true;
    };
  }, []);
  return table;
}

/**
 * Fee a buyer in `buyerState` would pay, given the states the goods are sold from.
 * Returns null when the buyer has no state yet.
 */
export function previewDeliveryFeeKobo(
  table: DeliveryTableView | null,
  buyerState: string,
  originStates: Array<string | undefined>,
): number | null {
  if (!table || !buyerState) return null;
  const overrides = new Map(table.centers.map((c) => [c.stateId, c.deliveryFeeKobo] as const));
  const sameState = originStates.length > 0 && originStates.every((state) => state === buyerState);
  return deliveryFeeKobo({
    sameState,
    destinationStateId: buyerState,
    centerOverrides: overrides,
    defaults: table.defaults,
  });
}
