import type { Metadata } from "next";
import { OfficerPortal } from "@/components/collection/OfficerPortal";

export const metadata: Metadata = {
  title: "Collection officer",
  description: "Apply to run a state's collection centre, or open your centre.",
};

export default function CollectionOfficerPage() {
  return <OfficerPortal />;
}
