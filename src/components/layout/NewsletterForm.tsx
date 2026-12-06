"use client";

import { useState } from "react";

export function NewsletterForm() {
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!email.trim()) return;
    setSubmitted(true);
    setEmail("");
  }

  return (
    <div className="w-full max-w-md">
      <form onSubmit={handleSubmit} className="flex flex-col gap-2.5 sm:flex-row">
        <input
          type="email"
          required
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (submitted) setSubmitted(false);
          }}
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
      {submitted && (
        <p className="mt-2 text-xs font-medium text-emerald-700">
          Thank you for joining OgoBest Boutique updates.
        </p>
      )}
    </div>
  );
}
