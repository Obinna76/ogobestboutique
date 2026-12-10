import type { Metadata } from "next";
import { SellerPage } from "@/components/sellers/SellerPage";

export const metadata: Metadata = {
  title: "Sell on OgoBest",
  description: "Apply to sell your products on OgoBest Boutique.",
};

export default function SellPage() {
  return <SellerPage />;
}
