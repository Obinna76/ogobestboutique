import type { Metadata } from "next";
import { SellerOrderDetail } from "@/components/sellers/SellerOrderDetail";

export const metadata: Metadata = {
  title: "Seller Order",
  description: "View and update one of your orders on OgoBest Boutique.",
};

export default async function SellerOrderPage({ params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;
  return (
    <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-10">
      <div className="rounded-3xl border border-[#ECE8E1] bg-surface p-6 sm:p-8">
        <SellerOrderDetail orderId={orderId} />
      </div>
    </main>
  );
}
