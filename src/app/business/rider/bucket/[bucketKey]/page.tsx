import type { Metadata } from "next";
import { RiderDashboard } from "@/components/rider/RiderDashboard";

export const metadata: Metadata = {
  title: "Bucket",
  description: "The deliveries inside one bucket.",
};

export default async function RiderBucketPage({ params }: { params: Promise<{ bucketKey: string }> }) {
  const { bucketKey } = await params;
  return <RiderDashboard view={{ kind: "bucket", bucketKey: decodeURIComponent(bucketKey) }} />;
}
