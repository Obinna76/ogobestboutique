"use client";

import { useState } from "react";
import { useAccountStore } from "@/lib/store/account-store";

/** Subscribe opens the sign-up form with this email already filled in. */
export function NewsletterForm() {
  const [email, setEmail] = useState("");
  const openAuth = useAccountStore((s) => s.openAuth);

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) return;
    openAuth("signup", trimmed);
    setEmail("");
  }

  return (
    <div className="w-full max-w-md">
      <form onSubmit={handleSubmit} className="flex flex-col gap-2.5 sm:flex-row">
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Enter your email address"
          aria-label="Email address"
          className="h-11 flex-1 rounded-[4px] border border-[#DED9D0] bg-white px-4 text-sm text-ink placeholder:text-ink-muted focus:border-ink focus:outline-none"
        />
        <button
          type="submit"
          className="h-11 shrink-0 rounded-[4px] bg-ink px-6 text-xs font-semibold tracking-wide text-white transition hover:bg-[#2A2A2A]"
        >
          Subscribe
        </button>
      </form>
    </div>
  );
}
