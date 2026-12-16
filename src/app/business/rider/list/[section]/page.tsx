import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RiderDashboard } from "@/components/rider/RiderDashboard";
import { isRiderSection } from "@/components/rider/rider-sections";

export const metadata: Metadata = {
  title: "Rider deliveries",
  description: "One section of your rider deliveries.",
};

export default async function RiderSectionPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (!isRiderSection(section)) notFound();
  return <RiderDashboard view={{ kind: "section", section }} />;
}
