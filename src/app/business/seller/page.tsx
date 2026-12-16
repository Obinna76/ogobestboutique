import type { Metadata } from "next";
import { SellerDashboard } from "@/components/sellers/SellerDashboard";

export const metadata: Metadata = {
  title: "Seller workspace",
  description: "Manage your products and orders on OgoBest Boutique.",
};

export default function SellerPage() {
  return <SellerDashboard />;
}
