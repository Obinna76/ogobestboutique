"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Heart } from "lucide-react";
import { ProductCard } from "@/components/shop/ProductCard";
import { logOut } from "@/lib/firebase/account";
import { getClientAuth } from "@/lib/firebase/client";
import { useAccountStore } from "@/lib/store/account-store";
import type { Product } from "@/types/store";

export default function LikesPage() {
  const status = useAccountStore((s) => s.status);
  const user = useAccountStore((s) => s.user);
  const profile = useAccountStore((s) => s.profile);
  const likedIds = useAccountStore((s) => s.likedIds);
  const openAuth = useAccountStore((s) => s.openAuth);
  const [products, setProducts] = useState<Product[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Reload the list whenever the set of liked products changes.
  const likedKey = likedIds.join(",");

  useEffect(() => {
    if (!user) return;
    let cancelled = false;

    (async () => {
      try {
        const token = await getClientAuth().currentUser?.getIdToken();
        const response = await fetch("/api/likes", {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        const data = (await response.json()) as { products?: Product[]; error?: string };
        if (!response.ok || !data.products) {
          throw new Error(data.error ?? "Could not load your likes.");
        }
        if (!cancelled) {
          setProducts(data.products);
          setError(null);
        }
      } catch (caught) {
        if (!cancelled) {
          setError(caught instanceof Error ? caught.message : "Could not load your likes.");
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user, likedKey]);

  if (status === "loading") {
    return <Shell><p className="text-sm text-[#6E6A63]">Loading…</p></Shell>;
  }

  if (status === "signed_out") {
    return (
      <Shell>
        <Heart className="mx-auto h-10 w-10 fill-red-600 text-red-600" />
        <h1 className="mt-4 font-sans text-2xl font-extrabold text-[#111111]">Your liked pieces</h1>
        <p className="mt-2 text-sm text-[#6E6A63]">Log in to see the products you have liked.</p>
        <button
          type="button"
          onClick={() => openAuth("login")}
          className="mt-6 rounded-full bg-[#111111] px-6 py-2.5 text-xs font-semibold tracking-wider text-white uppercase hover:bg-[#2A2A2A]"
        >
          Log In
        </button>
      </Shell>
    );
  }

  return (
    <main className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.22em] text-[#6E6A63] uppercase">
            Your account
          </p>
          <h1 className="mt-1 font-sans text-2xl font-extrabold text-[#111111] sm:text-3xl">
            Liked pieces
          </h1>
        </div>
        <button
          type="button"
          onClick={() => void logOut()}
          className="rounded-full border border-[#DED9D0] px-4 py-2 text-xs font-semibold text-[#111111] hover:border-[#111111]"
        >
          Log out
        </button>
      </div>

      <dl className="mt-6 grid gap-4 rounded-2xl border border-[#ECE8E1] bg-surface p-5 text-sm sm:grid-cols-3">
        <div>
          <dt className="text-xs font-semibold text-[#6E6A63]">Name</dt>
          <dd className="text-[#111111]">{profile?.name || user?.displayName || "Not set"}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold text-[#6E6A63]">Email</dt>
          <dd className="break-all text-[#111111]">{profile?.email || user?.email || "Not set"}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold text-[#6E6A63]">Phone</dt>
          <dd className="text-[#111111]">{profile?.phone || "Not set"}</dd>
        </div>
      </dl>

      {error && (
        <p role="alert" className="mt-6 rounded-xl bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
          {error}
        </p>
      )}

      {products === null && !error && (
        <p className="mt-10 text-sm text-[#6E6A63]">Loading your likes…</p>
      )}

      {products !== null && products.length === 0 && (
        <div className="mt-12 text-center">
          <p className="text-sm text-[#6E6A63]">You have not liked anything yet.</p>
          <Link
            href="/shop"
            className="mt-4 inline-block rounded-full bg-[#111111] px-6 py-2.5 text-xs font-semibold tracking-wider text-white uppercase hover:bg-[#2A2A2A]"
          >
            Browse the shop
          </Link>
        </div>
      )}

      {products !== null && products.length > 0 && (
        <div className="mt-10 grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-4 lg:gap-x-6">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </main>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-4 py-16 text-center">
      {children}
    </main>
  );
}
