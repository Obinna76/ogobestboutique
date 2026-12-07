"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { getClientAuth, isFirebaseClientConfigured } from "@/lib/firebase/client";

type GateState = "checking" | "admin" | "forbidden" | "unconfigured" | "error";

/**
 * Only renders children for a signed-in user whose ID token carries the
 * `admin: true` custom claim. Signed-out visitors are sent to the login page.
 * This is a UI guard; the API routes and Firestore rules enforce access too.
 */
export function AdminAuthGate({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [state, setState] = useState<GateState>(() =>
    isFirebaseClientConfigured() ? "checking" : "unconfigured",
  );

  useEffect(() => {
    if (!isFirebaseClientConfigured()) return;

    const auth = getClientAuth();
    return onAuthStateChanged(auth, async (user) => {
      if (!user) {
        router.replace("/admin/login");
        return;
      }
      try {
        // Force a refresh so claims granted after the last sign-in are picked up.
        const result = await user.getIdTokenResult(true);
        setState(result.claims.admin === true ? "admin" : "forbidden");
      } catch {
        setState("error");
      }
    });
  }, [router]);

  if (state === "admin") return <>{children}</>;

  const auth = isFirebaseClientConfigured() ? getClientAuth() : null;

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F7F5F2] px-4">
      <div className="w-full max-w-md rounded-3xl border border-[#ECE8E1] bg-surface p-8 text-center shadow-xs">
        {state === "checking" && (
          <p className="text-sm text-[#6E6A63]">Checking admin access…</p>
        )}
        {state === "unconfigured" && (
          <>
            <h1 className="font-sans text-xl font-extrabold text-[#111111]">Firebase not configured</h1>
            <p className="mt-2 text-xs text-[#6E6A63]">Add the NEXT_PUBLIC_FIREBASE_* keys to .env and restart the dev server.</p>
          </>
        )}
        {state === "forbidden" && (
          <>
            <h1 className="font-sans text-xl font-extrabold text-[#111111]">Not authorized</h1>
            <p className="mt-2 text-xs text-[#6E6A63]">
              This account does not have admin access. Ask the store owner to grant it.
            </p>
            <button
              type="button"
              onClick={() => auth && signOut(auth)}
              className="mt-6 h-11 w-full rounded-full bg-[#111111] text-xs font-semibold tracking-wider text-white uppercase"
            >
              Sign out
            </button>
          </>
        )}
        {state === "error" && (
          <>
            <h1 className="font-sans text-xl font-extrabold text-[#111111]">Could not verify access</h1>
            <p className="mt-2 text-xs text-[#6E6A63]">Check your connection and reload the page.</p>
          </>
        )}
      </div>
    </main>
  );
}
