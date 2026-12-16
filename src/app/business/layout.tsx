import { PartnerShell } from "@/components/partner/PartnerShell";
import { SelfieGate } from "@/components/business/SelfieGate";

export default function PartnerLayout({ children }: { children: React.ReactNode }) {
  return (
    <PartnerShell>
      <SelfieGate>{children}</SelfieGate>
    </PartnerShell>
  );
}
