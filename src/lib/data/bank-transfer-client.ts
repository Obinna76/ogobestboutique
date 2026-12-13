"use client";

import { useEffect, useState } from "react";
import { DEFAULT_BANK_TRANSFER } from "@/lib/constants/checkout";
import { subscribeToStoreSettings } from "@/lib/data/admin-sync";
import type { BankTransferDetails } from "@/types/store";

/** The bank account buyers transfer to, live from the admin's Settings. Falls back to the placeholder until one is saved. */
export function useBankTransferDetails(): BankTransferDetails {
  const [details, setDetails] = useState<BankTransferDetails>(DEFAULT_BANK_TRANSFER);

  useEffect(() => {
    return subscribeToStoreSettings(
      (settings) => {
        if (settings?.bankTransfer) setDetails(settings.bankTransfer);
      },
      () => {
        // Keep the fallback if settings can't be read; checkout still works.
      },
    );
  }, []);

  return details;
}
