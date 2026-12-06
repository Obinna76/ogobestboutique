"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, Lock } from "lucide-react";
import { STORE_INFO } from "@/lib/constants/store";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    // TODO (Phase 5): Wire Firebase Authentication email/password + Admin custom claim check
    router.push("/admin");
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F7F5F2] px-4 py-12">
      <div className="w-full max-w-md rounded-3xl border border-[#ECE8E1] bg-surface p-8 shadow-xs">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#111111] text-xs font-extrabold text-white">
            OB
          </span>
          <div>
            <p className="font-sans text-sm font-extrabold tracking-wide text-[#111111] uppercase">
              {STORE_INFO.name}
            </p>
            <p className="text-[11px] text-[#6E6A63]">Admin Portal</p>
          </div>
        </div>

        <h1 className="mt-6 font-sans text-2xl font-extrabold text-[#111111]">
          Sign in to Dashboard
        </h1>
        <p className="mt-1.5 text-xs text-[#6E6A63]">
          Manage Size × Color stock, confirm bank transfers, and update live
          delivery tracking.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="admin-email"
              className="block text-xs font-semibold text-[#111111]"
            >
              Admin Email
            </label>
            <input
              id="admin-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@ogobestboutique.com"
              className="mt-1.5 h-11 w-full rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-4 text-sm text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="admin-password"
              className="block text-xs font-semibold text-[#111111]"
            >
              Password
            </label>
            <input
              id="admin-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="mt-1.5 h-11 w-full rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-4 text-sm text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
            />
          </div>

          <button
            type="submit"
            className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#111111] text-xs font-semibold tracking-wider text-white uppercase transition hover:bg-[#2A2A2A]"
          >
            <Lock className="h-3.5 w-3.5" />
            Enter Admin Preview
          </button>
        </form>

        <div className="mt-6 rounded-xl bg-[#F7F5F2] p-3.5 text-[11px] text-[#5D5952]">
          Firebase Auth enforcement &amp; Admin role verification will be wired
          in Phase 5 once Firebase keys are added to <code>.env.local</code>.
        </div>

        <Link
          href="/"
          className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#111111] hover:underline"
        >
          Return to Storefront
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </main>
  );
}
