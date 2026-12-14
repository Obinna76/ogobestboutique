import type { Metadata } from "next";
import { RiderDashboard } from "@/components/rider/RiderDashboard";

export const metadata: Metadata = {
  title: "Rider deliveries",
  description: "Packages handed to you for delivery.",
};

export default function RiderPage() {
  return <RiderDashboard />;
}
