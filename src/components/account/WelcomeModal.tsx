"use client";

import Link from "next/link";
import { Heart, X } from "lucide-react";
import { useAccountStore } from "@/lib/store/account-store";

export function WelcomeModal() {
  const open = useAccountStore((s) => s.welcomeOpen);
  const name = useAccountStore((s) => s.profile?.name ?? "");
  const closeWelcome = useAccountStore((s) => s.closeWelcome);

  if (!open) return null;

  const firstName = name.trim().split(" ")[0];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4 py-8"
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to OgoBest Boutique"
    >
      <div className="relative w-full max-w-sm rounded-3xl border border-[#ECE8E1] bg-surface p-8 text-center shadow-xl">
        <button
          type="button"
          onClick={closeWelcome}
          aria-label="Close"
          className="absolute top-4 right-4 flex h-8 w-8 items-center justify-center rounded-full text-[#6E6A63] hover:bg-[#F7F5F2]"
        >
          <X className="h-4 w-4" />
        </button>

        <Heart className="mx-auto h-10 w-10 fill-red-600 text-red-600" />
        <h2 className="mt-4 font-sans text-xl font-extrabold text-[#111111]">
          Thank you for joining our community{firstName ? `, ${firstName}` : ""}!
        </h2>
        <p className="mt-3 text-sm text-[#6E6A63]">
          Tap the heart on any piece you love. Your likes are saved to your account.
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          <Link
            href="/shop"
            onClick={closeWelcome}
            className="h-11 rounded-full bg-[#111111] text-xs leading-[2.75rem] font-semibold tracking-wider text-white uppercase hover:bg-[#2A2A2A]"
          >
            Start shopping
          </Link>
          <button
            type="button"
            onClick={closeWelcome}
            className="h-11 rounded-full border border-[#DED9D0] text-xs font-semibold text-[#111111] hover:border-[#111111]"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
