import type { ComponentType, ReactNode } from "react";
import type { OutstandingOrder } from "@/lib/collection/awaiting";

export const OUTSTANDING_LABEL: Record<OutstandingOrder["status"], string> = {
  awaiting_payment: "Waiting for payment",
  awaiting_packing: "Not packed yet",
  packed: "Packed, not yet brought in",
};

/** A white card with a title, an optional count and an optional action. Used across the centre. */
export function CentreCard({
  title,
  count,
  action,
  children,
  className = "",
}: {
  title: string;
  count?: number;
  action?: { label: string; onClick: () => void };
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-2xl border border-[#E7E3DB] bg-white p-4 sm:p-5 ${className}`}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <h3 className="truncate font-sans text-sm font-bold text-[#111111] sm:text-base">{title}</h3>
          {count !== undefined && (
            <span className="shrink-0 rounded-full bg-[#F4F1EC] px-2 py-0.5 text-[11px] font-bold text-[#4D4942]">{count}</span>
          )}
        </div>
        {action && (
          <button type="button" onClick={action.onClick} className="shrink-0 text-xs font-semibold text-[#111111] hover:underline">
            {action.label}
          </button>
        )}
      </div>
      {children}
    </section>
  );
}

/** A summary number. With onClick it is a button that opens the matching tab. */
export function CentreStat({
  label,
  value,
  hint,
  icon: Icon,
  onClick,
  highlight,
}: {
  label: string;
  value: string;
  hint: string;
  icon: ComponentType<{ className?: string }>;
  onClick?: () => void;
  highlight?: boolean;
}) {
  const body = (
    <>
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold text-[#6E6A63]">{label}</p>
        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${highlight ? "bg-amber-100 text-amber-800" : "bg-[#F4F1EC] text-[#111111]"}`}>
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <p className="mt-3 font-sans text-3xl font-extrabold tracking-tight text-[#111111]">{value}</p>
      <p className="mt-1 text-[11px] leading-snug text-[#6E6A63]">{hint}</p>
    </>
  );
  const cls = "flex h-full flex-col rounded-2xl border border-[#E7E3DB] bg-white p-4 text-left sm:p-5";
  return onClick ? (
    <button type="button" onClick={onClick} className={`${cls} transition hover:border-[#111111]`}>
      {body}
    </button>
  ) : (
    <div className={cls}>{body}</div>
  );
}

export function CentreEmpty({ text }: { text: string }) {
  return <p className="rounded-xl bg-[#FAF8F5] px-4 py-6 text-center text-sm text-[#6E6A63]">{text}</p>;
}
