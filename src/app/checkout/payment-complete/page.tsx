import type { Metadata } from "next";
import { PaymentCompleteClient } from "@/components/checkout/PaymentCompleteClient";

export const metadata: Metadata = {
  title: "Payment Status",
};

export default async function PaymentCompletePage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const resolved = await searchParams;
  const code = typeof resolved.code === "string" ? resolved.code : "";
  const failed = resolved.status === "failed";
  return <PaymentCompleteClient orderCode={code} failed={failed} />;
}
