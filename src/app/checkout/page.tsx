import type { Metadata } from "next";
import { STORE_INFO } from "@/lib/constants/store";
import { CheckoutClient } from "@/components/checkout/CheckoutClient";

export const metadata: Metadata = {
  title: "Checkout",
  description: `Complete your ${STORE_INFO.name} order with Paystack, Bank Transfer, or Pay on Pickup at our Lagos head office or Enugu branch.`,
};

export default function CheckoutPage() {
  return <CheckoutClient />;
}
