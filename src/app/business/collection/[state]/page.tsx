import type { Metadata } from "next";
import { OfficerCentrePage } from "@/components/collection/OfficerCentrePage";

export const metadata: Metadata = {
  title: "Collection centre",
  description: "Confirm goods and hand buckets to the bus company for your state.",
};

export default async function CollectionCentrePage({ params }: { params: Promise<{ state: string }> }) {
  const { state } = await params;
  return <OfficerCentrePage stateSlug={state} />;
}
