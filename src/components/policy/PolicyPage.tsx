import type { ReactNode } from "react";
import Link from "next/link";
import { STORE_INFO } from "@/lib/constants/store";

/** Highlighted note for a detail the owner has not confirmed yet. Replace it before launch. */
export function ToConfirm({ children }: { children: ReactNode }) {
  return <mark className="rounded bg-amber-100 px-1.5 py-0.5 font-medium text-amber-900">Owner to confirm: {children}</mark>;
}

/** Shared layout for the policy pages: a title band, the last-updated date, and readable body text. */
export function PolicyPage({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  return (
    <main className="bg-surface">
      <section className="border-b border-[#ECE8E1] bg-[#F7F5F2]">
        <div className="mx-auto max-w-3xl px-5 py-12 sm:px-8 sm:py-16">
          <p className="text-[11px] font-semibold tracking-[0.22em] text-ink-muted uppercase">{STORE_INFO.name}</p>
          <h1 className="mt-3 font-display text-4xl font-bold tracking-tight text-ink sm:text-5xl">{title}</h1>
          <p className="mt-4 text-sm leading-7 text-ink-muted">{intro}</p>
        </div>
      </section>

      <div className="mx-auto max-w-3xl px-5 py-12 sm:px-8 sm:py-14">
        <article className="space-y-10 text-sm leading-7 text-ink sm:text-base">{children}</article>

        <p className="mt-14 border-t border-[#ECE8E1] pt-6 text-xs text-ink-muted">
          Questions? Email{" "}
          <a className="font-semibold text-ink underline" href={`mailto:${supportEmail()}`}>
            {supportEmail()}
          </a>
          , call <a className="font-semibold text-ink underline" href={STORE_INFO.phoneHref}>{STORE_INFO.phoneDisplay}</a>, or{" "}
          <Link className="font-semibold text-ink underline" href="/visit-us">
            visit us
          </Link>
          .
        </p>
      </div>
    </main>
  );
}

export function PolicySection({ heading, children }: { heading: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="font-display text-xl font-bold tracking-tight text-ink sm:text-2xl">{heading}</h2>
      <div className="mt-3 space-y-3 text-ink-muted">{children}</div>
    </section>
  );
}

export function supportEmail(): string {
  return process.env.SUPPORT_EMAIL || "support@ogobestboutique.com.ng";
}
