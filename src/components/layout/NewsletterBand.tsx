"use client";

import { NewsletterForm } from "@/components/layout/NewsletterForm";
import { useAccountStore } from "@/lib/store/account-store";

/** The "Join our newsletter" band. Hidden for signed-in customers. */
export function NewsletterBand() {
  const signedIn = useAccountStore((s) => s.status === "signed_in");
  if (signedIn) return null;

  return (
    <div className="mx-auto max-w-7xl px-4 pb-10 pt-4 sm:px-6 lg:px-10">
      <div className="flex flex-col justify-between gap-6 rounded-xl bg-[#F2EFE9] px-6 py-8 sm:px-10 lg:flex-row lg:items-center">
        <div>
          <h2 className="font-sans text-sm font-extrabold tracking-[0.06em] uppercase text-ink">
            JOIN OUR NEWSLETTER
          </h2>
          <p className="mt-1 text-xs text-ink-muted sm:text-sm">
            Get early access to new drops, restocks, and boutique updates.
          </p>
        </div>
        <NewsletterForm />
      </div>
    </div>
  );
}
