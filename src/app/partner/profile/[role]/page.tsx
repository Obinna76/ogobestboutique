import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PartnerProfilePage, type PartnerRole } from "@/components/partner/PartnerProfilePage";

export const metadata: Metadata = {
  title: "Your profile",
  description: "View and update your OgoBest partner details.",
};

const ROLES: PartnerRole[] = ["rider", "seller", "collection"];

export default async function PartnerProfileRoute({ params }: { params: Promise<{ role: string }> }) {
  const { role } = await params;
  if (!ROLES.includes(role as PartnerRole)) notFound();
  return <PartnerProfilePage role={role as PartnerRole} />;
}
