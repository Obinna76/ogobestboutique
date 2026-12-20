"use client";

import { useState } from "react";

/** Confirms the opt-out and offers an undo. Works without signing in. */
export function UnsubscribeClient({ uid, token }: { uid: string; token: string }) {
  const [status, setStatus] = useState<"idle" | "busy" | "unsubscribed" | "resubscribed" | "error">("idle");

  async function change(action: "unsubscribe" | "resubscribe") {
    setStatus("busy");
    try {
      const query = new URLSearchParams({ u: uid, t: token });
      if (action === "resubscribe") query.set("action", "resubscribe");
      const response = await fetch(`/api/unsubscribe?${query.toString()}`, { method: "POST" });
      if (!response.ok) throw new Error("bad link");
      setStatus(action === "unsubscribe" ? "unsubscribed" : "resubscribed");
    } catch {
      setStatus("error");
    }
  }

  if (!uid || !token) {
    return <p className="text-sm text-ink-muted">This link is not valid. Use the link from the email you received.</p>;
  }

  if (status === "unsubscribed") {
    return (
      <div>
        <h1 className="font-display text-2xl font-bold text-ink">You are unsubscribed</h1>
        <p className="mt-3 text-sm leading-6 text-ink-muted">
          You will no longer receive promotional emails from OgoBest Boutique. You will still get emails about your orders.
        </p>
        <button
          type="button"
          onClick={() => change("resubscribe")}
          className="mt-6 h-11 rounded-full border border-[#DED9D0] px-6 text-sm font-semibold text-ink hover:bg-[#F7F5F2]"
        >
          Undo, subscribe me again
        </button>
      </div>
    );
  }

  if (status === "resubscribed") {
    return (
      <div>
        <h1 className="font-display text-2xl font-bold text-ink">You are subscribed again</h1>
        <p className="mt-3 text-sm leading-6 text-ink-muted">You will receive our promotional emails again.</p>
      </div>
    );
  }

  return (
    <div>
      <h1 className="font-display text-2xl font-bold text-ink">Email preferences</h1>
      <p className="mt-3 text-sm leading-6 text-ink-muted">
        Stop receiving promotional emails from OgoBest Boutique. You will still get emails about your orders.
      </p>
      <button
        type="button"
        onClick={() => change("unsubscribe")}
        disabled={status === "busy"}
        className="mt-6 h-11 rounded-full bg-ink px-6 text-sm font-semibold text-white hover:bg-[#2A2A2A] disabled:opacity-60"
      >
        {status === "busy" ? "Saving..." : "Unsubscribe"}
      </button>
      {status === "error" && <p className="mt-4 text-sm text-red-700">This link is not valid or has expired. Reply to any of our emails and we will remove you.</p>}
    </div>
  );
}
