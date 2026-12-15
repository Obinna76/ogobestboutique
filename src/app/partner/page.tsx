import type { Metadata } from "next";
import Link from "next/link";
import { PartnerCard, PartnerHeader } from "@/components/partner/ui";

export const metadata: Metadata = {
  title: "OgoBest Partner",
  description: "Workspaces for OgoBest riders, sellers and collection officers.",
};

const WORKSPACES = [
  { href: "/partner/rider", title: "Rider", text: "Accept deliveries in your state and mark them delivered." },
  { href: "/partner/seller", title: "Seller", text: "Manage your products and pack your orders." },
  { href: "/partner/collection", title: "Collection officer", text: "Run your state's collection centre." },
];

export default function PartnerHubPage() {
  return (
    <div className="space-y-6">
      <PartnerHeader eyebrow="OgoBest Partner" title="Choose your workspace" subtitle="Sign in with the account you registered with." />
      <div className="grid gap-3 sm:grid-cols-3">
        {WORKSPACES.map((w) => (
          <Link key={w.href} href={w.href} className="group">
            <PartnerCard className="h-full transition group-hover:border-[#111111]">
              <p className="font-sans text-base font-bold">{w.title}</p>
              <p className="mt-1 text-xs text-[#6E6A63]">{w.text}</p>
              <p className="mt-4 text-xs font-semibold text-[#111111]">Open →</p>
            </PartnerCard>
          </Link>
        ))}
      </div>
    </div>
  );
}
