import type { Metadata } from "next";
import { STORE_INFO } from "@/lib/constants/store";
import { CheckoutClient } from "@/components/checkout/CheckoutClient";

export const metadata: Metadata = {
  title: "Checkout",
  description: `Complete your ${STORE_INFO.name} order with Paystack, Bank Transfer, or Pay on Pickup at Ogbete Main Market, Enugu.`,
};

export default function CheckoutPage() {
  return <CheckoutClient />;
}
