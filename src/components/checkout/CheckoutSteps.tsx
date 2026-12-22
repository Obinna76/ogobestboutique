"use client";

import Image from "next/image";
import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { formatNaira } from "@/lib/utils/currency";
import type { CartItem } from "@/types/store";

export interface CheckoutStepDef {
  title: string;
  description: string;
}

/**
 * Numbered checkout progress. Finished steps show a tick and can be clicked to go back;
 * steps the buyer has already reached can be revisited too. Later steps are locked.
 */
export function CheckoutStepper({
  steps,
  current,
  maxReached,
  onSelect,
}: {
  steps: readonly CheckoutStepDef[];
  current: number;
  maxReached: number;
  onSelect: (index: number) => void;
}) {
  return (
    <nav aria-label="Checkout progress">
      <p className="text-xs font-medium text-[#6E6A63] sm:hidden">
        Step {current + 1} of {steps.length}
        <span className="mx-1.5 text-[#C9C3B8]">·</span>
        <span className="font-semibold text-[#111111]">{steps[current]?.title}</span>
      </p>
      <ol className="mt-3 flex items-center sm:mt-0">
        {steps.map((step, index) => {
          const done = index < current;
          const active = index === current;
          const reachable = !active && index <= maxReached;
          const circle = done
            ? "border-[#111111] bg-[#111111] text-white"
            : active
              ? "border-[#111111] bg-white text-[#111111] ring-4 ring-[#111111]/10"
              : "border-[#DED9D0] bg-white text-[#9E9990]";
          const content = (
            <>
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold transition-colors ${circle}`}
              >
                {done ? <Check className="h-4 w-4" strokeWidth={3} aria-hidden /> : index + 1}
              </span>
              <span
                className={`hidden text-xs font-semibold whitespace-nowrap sm:block ${
                  done || active ? "text-[#111111]" : "text-[#9E9990]"
                }`}
              >
                {step.title}
              </span>
            </>
          );
          const isLast = index === steps.length - 1;

          return (
            <li
              key={step.title}
              aria-current={active ? "step" : undefined}
              className={`flex items-center ${isLast ? "" : "flex-1"}`}
            >
              {reachable ? (
                <button
                  type="button"
                  onClick={() => onSelect(index)}
                  aria-label={`Step ${index + 1}, ${step.title}${done ? ", completed" : ""}. Go back to this step`}
                  className="flex items-center gap-2.5 rounded-full outline-offset-4 transition hover:opacity-75"
                >
                  {content}
                </button>
              ) : (
                <span className="flex items-center gap-2.5">
                  {content}
                  <span className="sr-only">
                    {`Step ${index + 1}, ${step.title}${active ? ", current step" : ", not started"}`}
                  </span>
                </span>
              )}
              {!isLast && (
                <span aria-hidden className="mx-2.5 h-0.5 flex-1 overflow-hidden rounded-full bg-[#E4DFD6] sm:mx-4">
                  <span
                    className={`block h-full bg-[#111111] transition-all duration-500 ease-out motion-reduce:transition-none ${
                      done ? "w-full" : "w-0"
                    }`}
                  />
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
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
  onEdit: () => void;
  children: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4 p-4 sm:p-5">
      <div className="min-w-0">
        <p className="text-[11px] font-semibold tracking-[0.16em] text-[#6E6A63] uppercase">{title}</p>
        <div className="mt-1.5 space-y-0.5 text-sm text-[#111111]">{children}</div>
      </div>
      <button
        type="button"
        onClick={onEdit}
        aria-label={`Edit ${title.toLowerCase()}`}
        className="shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold text-[#111111] underline-offset-4 transition hover:bg-[#F7F5F2] hover:underline"
      >
        Edit
      </button>
    </div>
  );
}

/** The round selection mark on a choice card. */
export function SelectDot({ selected }: { selected: boolean }) {
  return (
    <span
      aria-hidden
      className={`mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
        selected ? "border-[#111111]" : "border-[#CFC9BE]"
      }`}
    >
      <span className={`h-2 w-2 rounded-full transition-transform ${selected ? "scale-100 bg-[#111111]" : "scale-0"}`} />
    </span>
  );
}
