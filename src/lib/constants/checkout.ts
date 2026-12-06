import { nairaToKobo } from "@/lib/utils/currency";
import type { BankTransferDetails, DeliveryZone } from "@/types/store";

export const DELIVERY_ZONES: Array<{
  id: DeliveryZone;
  label: string;
  eta: string;
  feeKobo: number;
  description: string;
}> = [
  {
    id: "enugu_metro",
    label: "Enugu Metro Dispatch",
    eta: "Same-day / Next business day",
    feeKobo: nairaToKobo(2500),
    description:
      "Rider delivery across New Haven, Independence Layout, GRA, Achara Layout, Trans-Ekulu & Enugu city.",
  },
  {
    id: "interstate",
    label: "Interstate Delivery (Nigeria)",
    eta: "2–4 business days via waybill",
    feeKobo: nairaToKobo(5500),
    description:
      "Nationwide transport park waybill or courier dispatch (Lagos, Abuja, Port Harcourt, Onitsha, Owerri & more).",
  },
];

export const DEFAULT_BANK_TRANSFER: BankTransferDetails = {
  bankName: "OgoBest Business Bank (Placeholder)",
  accountName: "OgoBest Boutique",
  accountNumber: "0000000000",
};

export function getDeliveryFeeKobo(
  fulfillmentType: "delivery" | "pickup",
  zone: DeliveryZone,
): number {
  if (fulfillmentType === "pickup") return 0;
  const match = DELIVERY_ZONES.find((z) => z.id === zone);
  return match?.feeKobo ?? nairaToKobo(2500);
}
