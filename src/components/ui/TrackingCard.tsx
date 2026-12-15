import Link from "next/link";
import { MapPin, Navigation } from "lucide-react";

/**
 * Dark tracking card, matching the customer's tracking page: tracking number, current position,
 * and a status dot that pulses while the package is actively moving.
 *
 * `compact` is the list version: one flex row with the number on the left and the status on the right.
 */
/**
 * Dot colours. "active" = green pulsing (moving), "waiting" = yellow pulsing (needs a step, e.g. payment),
 * "idle" = grey still (complete), "failed" = red still (cancelled).
 */
export type DotTone = "active" | "ready" | "waiting" | "idle" | "failed";

const DOT_CLASS: Record<DotTone, { ping: string | null; dot: string }> = {
  active: { ping: "bg-[#A3E635]", dot: "bg-[#A3E635]" },
  ready: { ping: null, dot: "bg-[#A3E635]" },
  waiting: { ping: "bg-[#FACC15]", dot: "bg-[#FACC15]" },
  idle: { ping: null, dot: "bg-white/35" },
  failed: { ping: null, dot: "bg-[#F87171]" },
};

export function TrackingCard({
  code,
  location,
  status,
  active,
  tone,
  href,
  footer,
  subtitle,
  compact = false,
}: {
  code: string;
  location: string;
  status: string;
  /** Used when `tone` is not given: true = green pulsing, false = grey still. */
  active: boolean;
  /** Overrides `active` when given. Other lists leave it out and keep the old behaviour. */
  tone?: DotTone;
  href?: string;
  footer?: string;
  /** Compact mode only: a small muted line under the code, e.g. the order date and time. */
  subtitle?: string;
  compact?: boolean;
}) {
  const resolved = DOT_CLASS[tone ?? (active ? "active" : "idle")];
  const dot = (
    <span className="relative flex h-2.5 w-2.5 shrink-0">
      {resolved.ping && <span className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${resolved.ping}`} />}
      <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${resolved.dot}`} />
    </span>
  );

  if (compact) {
    const row = (
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-mono text-xs font-semibold tracking-wider text-white/75 uppercase">{code}</p>
          {subtitle && <p className="mt-0.5 text-[11px] text-white/55">{subtitle}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {dot}
          <span className="text-xs font-semibold text-white lowercase">{status}</span>
        </div>
      </div>
    );
    const compactClass = "relative block w-full overflow-hidden rounded-2xl bg-[#161616] px-5 py-4 text-left text-white";
    if (href) {
      return (
        <Link href={href} className={`${compactClass} transition hover:ring-2 hover:ring-[#A3E635]/50`}>
          {row}
        </Link>
      );
    }
    return <div className={compactClass}>{row}</div>;
  }

  const body = (
    <>
      {/* Route map backdrop, same as the customer's tracking card */}
      <svg
        aria-hidden="true"
        viewBox="0 0 420 220"
        className="pointer-events-none absolute inset-y-0 right-0 h-full w-[70%] opacity-85"
      >
        {/* Subtle city grid lines */}
        <path
          d="M60 0 V220 M140 0 V220 M220 0 V220 M300 0 V220 M0 55 H420 M0 115 H420 M0 175 H420"
          stroke="#262626"
          strokeWidth="1"
        />
        {/* Curved active route path */}
        <path
          d="M75 170 C 140 165, 175 105, 240 100 C 295 95, 330 60, 365 42"
          fill="none"
          stroke="#A3E635"
          strokeWidth="2.5"
          strokeDasharray="5 4"
        />
        {/* Origin Ring */}
        <circle cx="75" cy="170" r="8" fill="#2A2A2A" stroke="#A3E635" strokeWidth="2" />
        {/* Moving Checkpoint */}
        <circle cx="240" cy="100" r="14" fill="#A3E635" fillOpacity="0.18" />
        <circle cx="240" cy="100" r="5" fill="#A3E635" />
        {/* Destination Pin */}
        <circle cx="365" cy="42" r="9" fill="#A3E635" fillOpacity="0.22" />
        <circle cx="365" cy="42" r="4" fill="#FFFFFF" />
      </svg>
      <div className="relative z-10">
        <p className="font-mono text-xs font-semibold tracking-wider text-white/75 uppercase">{code}</p>
        <div className="mt-4">
          <p className="text-[11px] text-white/55">Current location</p>
          <div className="mt-1 flex items-start gap-2">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#A3E635]" aria-hidden />
            <p className="text-sm font-semibold leading-snug text-white">{location}</p>
          </div>
        </div>
      </div>

      <div className="relative z-10 mt-5 flex items-end justify-between gap-3">
        <div>
          <p className="text-[11px] text-white/55">Status</p>
          <div className="mt-1 inline-flex items-center gap-2">
            {dot}
            <span className="text-xs font-semibold text-white lowercase">{status}</span>
          </div>
          {footer && <p className="mt-1 text-[11px] text-white/60">{footer}</p>}
        </div>
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[#111111] shadow-sm">
          <Navigation className="h-4 w-4" aria-hidden />
        </div>
      </div>
    </>
  );

  const className =
    "relative flex min-h-[200px] w-full flex-col justify-between overflow-hidden rounded-2xl bg-[#161616] p-5 text-left text-white sm:p-6";

  if (href) {
    return (
      <Link href={href} className={`${className} transition hover:ring-2 hover:ring-[#A3E635]/50`}>
        {body}
      </Link>
    );
  }
  return <div className={className}>{body}</div>;
}
