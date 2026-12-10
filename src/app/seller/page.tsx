import type { Metadata } from "next";
import { SellerDashboard } from "@/components/sellers/SellerDashboard";

export const metadata: Metadata = {
  title: "Seller Dashboard",
  description: "Post your products and manage orders on OgoBest Boutique.",
};

export default function SellerPage() {
  return <SellerDashboard />;
}
