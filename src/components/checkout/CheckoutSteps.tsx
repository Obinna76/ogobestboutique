"use client";

import Image from "next/image";
import type { ReactNode } from "react";
import { formatNaira } from "@/lib/utils/currency";
import type { CartItem } from "@/types/store";

export interface CheckoutStepDef {
  title: string;
  description: string;
}

/** The bag's items and totals. Used in the desktop sidebar and the phone's collapsible summary. */
export function OrderSummary({
  items,
  subtotalKobo,
  deliveryLabel,
  deliveryFeeLabel,
  totalKobo,
}: {
  items: CartItem[];
  subtotalKobo: number;
  deliveryLabel: string;
  deliveryFeeLabel: string;
  totalKobo: number;
}) {
  return (
    <div>
      <ul className="divide-y divide-[#E4DFD6]">
        {items.map((item) => (
          <li key={item.sku} className="flex items-center gap-3.5 py-3.5">
            <div className="relative h-16 w-14 shrink-0 overflow-hidden rounded-lg bg-[#EFEDE8]">
              <Image src={item.imageUrl} alt={item.name} fill sizes="56px" className="object-cover" />
              {item.quantity > 1 && (
                <span className="absolute top-1 right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#111111]/85 px-1.5 text-[10px] font-bold text-white">
                  {item.quantity}
                </span>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-[#111111] sm:text-sm">{item.name}</p>
              <p className="mt-0.5 text-xs text-[#6E6A63]">
                {item.color} · Size {item.size}
                {item.quantity > 1 ? ` · Qty ${item.quantity}` : ""}
              </p>
            </div>
            <span className="text-xs font-semibold text-[#111111] sm:text-sm">
              {formatNaira(item.unitPriceKobo * item.quantity)}
            </span>
          </li>
        ))}
      </ul>

      <dl className="mt-4 space-y-2 border-t border-[#E4DFD6] pt-4 text-xs sm:text-sm">
        <div className="flex justify-between text-[#5D5952]">
          <dt>Subtotal</dt>
          <dd>{formatNaira(subtotalKobo)}</dd>
        </div>
        <div className="flex justify-between gap-4 text-[#5D5952]">
          <dt className="min-w-0 truncate">{deliveryLabel}</dt>
          <dd className="shrink-0">{deliveryFeeLabel}</dd>
        </div>
        <div className="flex justify-between border-t border-[#E4DFD6] pt-3 text-base font-extrabold text-[#111111]">
          <dt>Total</dt>
          <dd>{formatNaira(totalKobo)}</dd>
        </div>
      </dl>
    </div>
  );
}

/** One block of the Review step, with an Edit button that returns to the step it came from. */
export function ReviewSection({
  title,
  onEdit,
  children,
}: {
  title: string;
  onEdit?: () => void;
  children: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4 p-4 sm:p-5">
      <div className="min-w-0">
        <p className="text-[11px] font-semibold tracking-[0.16em] text-[#6E6A63] uppercase">{title}</p>
        <div className="mt-1.5 space-y-0.5 text-sm text-[#111111]">{children}</div>
      </div>
      {onEdit && (
        <button
          type="button"
          onClick={onEdit}
          aria-label={`Edit ${title.toLowerCase()}`}
          className="shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold text-[#111111] underline-offset-4 transition hover:bg-[#F7F5F2] hover:underline"
        >
          Edit
        </button>
      )}
    </div>
  );
}
