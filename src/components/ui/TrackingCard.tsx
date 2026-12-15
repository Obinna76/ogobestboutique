import Link from "next/link";
import { MapPin, Navigation } from "lucide-react";

/**
 * Dark tracking card, matching the customer's tracking page: tracking number, current position,
 * and a status dot that pulses while the package is actively moving.
 *
 * `compact` is the list version: one flex row with the number on the left and the status on the right.
 */
export function TrackingCard({
  code,
  location,
  status,
  active,
  href,
  footer,
  compact = false,
}: {
  code: string;
  location: string;
  status: string;
  active: boolean;
  href?: string;
  footer?: string;
  compact?: boolean;
}) {
  const dot = (
    <span className="relative flex h-2.5 w-2.5 shrink-0">
      {active && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#A3E635] opacity-75" />}
      <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${active ? "bg-[#A3E635]" : "bg-white/35"}`} />
    </span>
  );

  if (compact) {
    const row = (
      <div className="flex items-center justify-between gap-3">
        <p className="min-w-0 truncate font-mono text-xs font-semibold tracking-wider text-white/75 uppercase">{code}</p>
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
