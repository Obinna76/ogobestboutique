"use client";

import { Phone } from "lucide-react";
import type { CarrierInfo, TrackingStatus } from "@/types/store";
import { buildWhatsAppUrl, normalizeNigerianWhatsApp } from "@/lib/utils/whatsapp";
import { WhatsAppLink } from "@/components/ui/WhatsAppLink";

const RIDER_STAGES: TrackingStatus[] = ["in_transit", "out_for_delivery", "delivered"];

/** Shows the buyer the rider delivering their order, with call and WhatsApp buttons. */
export function DeliveryRiderCard({
  carrier,
  status,
  orderCode,
  buyerName,
}: {
  carrier?: CarrierInfo;
  status: TrackingStatus;
  orderCode: string;
  buyerName: string;
}) {
  if (!carrier?.riderName || !RIDER_STAGES.includes(status)) return null;

  const waNumber = carrier.riderPhone ? normalizeNigerianWhatsApp(carrier.riderPhone) : null;
  const waHref = waNumber
    ? buildWhatsAppUrl(`Hello ${carrier.riderName}, this is about the delivery of order ${orderCode} to ${buyerName}.`, waNumber)
    : null;

  return (
    <div className="rounded-2xl border border-[#ECE8E1] bg-surface p-6">
      <h2 className="font-sans text-base font-bold text-[#111111]">Your rider</h2>
      <p className="mt-2 text-sm font-semibold text-[#111111]">{carrier.riderName}</p>
      {carrier.courierName && <p className="text-xs text-[#6E6A63]">{carrier.courierName}</p>}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {carrier.riderPhone && (
          <a
            href={`tel:${carrier.riderPhone.replace(/\s/g, "")}`}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#DED9D0] px-3 py-1.5 text-xs font-semibold text-[#111111] hover:bg-[#F7F5F2]"
          >
            <Phone className="h-3.5 w-3.5" /> {carrier.riderPhone}
          </a>
        )}
        <WhatsAppLink href={waHref} label="WhatsApp rider" />
      </div>
    </div>
  );
}
