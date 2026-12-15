export interface StepDef {
  title: string;
}

/** Stage labels only: the current stage is black with a dash under it, the others are grey. */
export function Stepper({ steps, current }: { steps: StepDef[]; current: number }) {
  return (
    <ol aria-label="Registration steps" className="flex items-start justify-between gap-2">
      {steps.map((step, index) => {
        const active = index === current;
        return (
          <li
            key={step.title}
            aria-current={active ? "step" : undefined}
            className={`flex min-w-0 flex-1 flex-col items-center text-center text-[11px] font-semibold leading-tight ${
              active ? "text-[#111111]" : "text-[#9E9990]"
            }`}
          >
            <span className="truncate">{step.title}</span>
            <span aria-hidden className={`mt-0.5 ${active ? "text-[#111111]" : "text-transparent"}`}>
              —
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** Back and Continue (or Submit on the last step). Forms handle the submit event. */
export function StepNav({
  onBack,
  nextLabel,
  busy,
}: {
  onBack?: () => void;
  nextLabel: string;
  busy?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-3 pt-2">
      {onBack ? (
        <button
          type="button"
          onClick={onBack}
          disabled={busy}
          className="h-11 rounded-full border border-[#DED9D0] px-5 text-xs font-semibold text-[#111111] hover:border-[#111111] disabled:opacity-40"
        >
          Back
        </button>
      ) : (
        <span />
      )}
      <button
        type="submit"
        disabled={busy}
        className="h-11 min-w-[9rem] rounded-full bg-[#111111] px-6 text-xs font-semibold tracking-wide text-white hover:bg-[#2A2A2A] disabled:opacity-40"
      >
        {busy ? "Please wait…" : nextLabel}
      </button>
    </div>
  );
}
