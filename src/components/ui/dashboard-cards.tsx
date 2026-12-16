import type { ComponentType, ReactNode } from "react";

/** A white card with a title, an optional count and an optional action. Shared by the seller and collection dashboards. */
export function DashCard({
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
export function DashStat({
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
      <p className="mt-3 font-sans text-2xl font-extrabold tracking-tight text-[#111111] sm:text-3xl">{value}</p>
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

export function DashEmpty({ text }: { text: string }) {
  return <p className="rounded-xl bg-[#FAF8F5] px-4 py-6 text-center text-sm text-[#6E6A63]">{text}</p>;
}

export interface DashNavItem<K extends string> {
  key: K;
  label: string;
  icon: ComponentType<{ className?: string }>;
  badge?: number;
  badgeLabel?: string;
}

/** Section tabs: four equal tabs on phones, a sidebar on desktop. */
export function DashNav<K extends string>({
  ariaLabel,
  items,
  active,
  onSelect,
}: {
  ariaLabel: string;
  items: DashNavItem<K>[];
  active: K;
  onSelect: (key: K) => void;
}) {
  return (
    <nav aria-label={ariaLabel} className="grid grid-cols-4 gap-1 rounded-2xl border border-[#E7E3DB] bg-white p-1 lg:flex lg:flex-col lg:gap-1 lg:border-0 lg:bg-transparent lg:p-0">
      {items.map((item) => {
        const selected = active === item.key;
        const Icon = item.icon;
        return (
          <button
            key={item.key}
            type="button"
            onClick={() => onSelect(item.key)}
            aria-current={selected ? "page" : undefined}
            className={`relative flex flex-col items-center justify-center gap-1 rounded-xl px-1 py-2.5 text-center transition lg:flex-row lg:justify-between lg:gap-3 lg:rounded-2xl lg:px-4 lg:py-3 lg:text-left ${
              selected ? "bg-[#111111] text-white" : "text-[#111111] hover:bg-[#F7F5F2]"
            }`}
          >
            <Icon className="h-4 w-4 lg:hidden" />
            <span className="text-[11px] leading-tight font-semibold sm:text-xs lg:text-sm">{item.label}</span>
            {item.badge !== undefined && item.badge > 0 && (
              <span
                aria-label={item.badgeLabel ?? `${item.badge} waiting`}
                className="absolute top-1 right-1 min-w-[18px] rounded-full bg-rose-600 px-1 text-[10px] leading-[18px] font-bold text-white lg:static"
              >
                {item.badge}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
}
