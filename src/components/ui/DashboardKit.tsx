"use client";

export function StatCard({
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
  icon: React.ComponentType<{ className?: string }>;
  onClick?: () => void;
  highlight?: boolean;
}) {
  const body = (
    <>
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold text-[#6E6A63]">{label}</p>
        <Icon className="h-4 w-4 text-[#6E6A63]" />
      </div>
      <p className="mt-3 font-sans text-2xl font-extrabold tracking-tight text-[#111111]">{value}</p>
      <p className={`mt-1 text-[11px] ${highlight ? "font-semibold text-amber-700" : "text-[#6E6A63]"}`}>{hint}</p>
    </>
  );
  const cls = "rounded-3xl border border-[#ECE8E1] bg-[#FBFAF8] p-5 text-left shadow-[0_1px_0_rgba(0,0,0,0.02)]";
  return onClick ? (
    <button type="button" onClick={onClick} className={`${cls} transition hover:border-[#111111]`}>
      {body}
    </button>
  ) : (
    <div className={cls}>{body}</div>
  );
}

export function Panel({
  title,
  children,
  className = "",
  action,
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
  action?: { label: string; onClick: () => void };
}) {
  return (
    <section className={`rounded-3xl border border-[#ECE8E1] bg-[#FBFAF8] p-5 sm:p-6 ${className}`}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3 className="font-sans text-base font-bold text-[#111111]">{title}</h3>
        {action && (
          <button type="button" onClick={action.onClick} className="text-xs font-semibold text-[#111111] hover:underline">
            {action.label} →
          </button>
        )}
      </div>
      {children}
    </section>
  );
}
