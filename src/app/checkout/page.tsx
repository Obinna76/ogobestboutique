import type { Metadata } from "next";
import { STORE_INFO } from "@/lib/constants/store";
import { CheckoutClient } from "@/components/checkout/CheckoutClient";

export const metadata: Metadata = {
  title: "Checkout",
  description: `Complete your ${STORE_INFO.name} order with Paystack or Bank Transfer, with delivery to your state.`,
};

export default function CheckoutPage() {
  return <CheckoutClient />;
}
