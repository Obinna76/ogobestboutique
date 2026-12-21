"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { fetchMySeller, fetchMyShopSlug, updateMyShopPhoto } from "@/lib/sellers/client";
import { uploadShopFrontImage } from "@/lib/cloudinary/upload";
import { useAccountStore } from "@/lib/store/account-store";
import type { Seller } from "@/types/store";
import { SellerApplyForm } from "@/components/sellers/SellerApplyForm";

const cardClass = "mx-auto max-w-xl rounded-3xl border border-[#ECE8E1] bg-surface p-7 sm:p-9";

export function SellerPage() {
  const router = useRouter();
  const isAdmin = useAccountStore((s) => s.isAdmin);
  const status = useAccountStore((s) => s.status);
  // Admins never see the seller page; they go to the admin dashboard.
  useEffect(() => {
    if (isAdmin) router.replace("/admin");
  }, [isAdmin, router]);
  const openAuth = useAccountStore((s) => s.openAuth);
  const [seller, setSeller] = useState<Seller | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (status !== "signed_in") return;
    let active = true;
    fetchMySeller()
      .then((s) => {
        if (active) setSeller(s);
      })
      .catch((err: unknown) => {
        if (active) setLoadError(err instanceof Error ? err.message : "Could not load your account.");
      })
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [status]);

  if (isAdmin) return null;

  return (
    <main className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-10">
      <div className={cardClass}>
        <h1 className="font-sans text-2xl font-extrabold tracking-tight text-[#111111]">Sell on OgoBest</h1>

        {status === "loading" && <p className="mt-4 text-sm text-[#6E6A63]">Loading…</p>}

        {status === "signed_out" && (
          <div className="mt-4 space-y-4">
            <p className="text-sm text-[#4D4942]">
              Log in or register a business first. Then tell us about your business to start selling.
            </p>
            <button
              type="button"
              onClick={() => openAuth("login")}
              className="h-11 rounded-full bg-[#111111] px-6 text-xs font-semibold text-white hover:bg-[#2A2A2A]"
            >
              Log in to register a business
            </button>
          </div>
        )}

        {status === "signed_in" && !loaded && !loadError && (
          <p className="mt-4 text-sm text-[#6E6A63]">Loading your application…</p>
        )}

        {status === "signed_in" && loadError && (
          <p role="alert" className="mt-4 text-sm text-red-700">
            {loadError}
          </p>
        )}

        {status === "signed_in" && loaded && !seller && (
          <div className="mt-5 space-y-5">
            <p className="text-sm text-[#4D4942]">
              Fill in your business details and bank account. Admin approves each seller before you can post products.
            </p>
            <SellerApplyForm onSubmitted={setSeller} />
          </div>
        )}

        {status === "signed_in" && seller && (
          <>
            <SellerStatusMessage seller={seller} />
            <SubmittedDetails seller={seller} onChange={setSeller} />
          </>
        )}
      </div>
    </main>
  );
}

function SellerStatusMessage({ seller }: { seller: Seller }) {
  if (seller.status === "pending") {
    return (
      <div className="mt-5 space-y-2 text-sm text-[#4D4942]">
        <p className="font-semibold text-[#111111]">Application received</p>
        <p>
          {seller.businessName} is waiting for admin approval. We&apos;ll contact you once it&apos;s reviewed.
        </p>
      </div>
    );
  }
  if (seller.status === "approved") {
    return (
      <div className="mt-5 space-y-2 text-sm text-[#4D4942]">
        <p className="font-semibold text-emerald-700">You&apos;re approved to sell</p>
        <Link href="/business/seller" className="inline-flex h-11 items-center rounded-full bg-[#111111] px-6 text-xs font-semibold text-white hover:bg-[#2A2A2A]">
          Open seller dashboard
        </Link>
      </div>
    );
  }
  return (
    <div className="mt-5 space-y-2 text-sm text-[#4D4942]">
      <p className="font-semibold text-red-700">
        Your seller account is {seller.status === "rejected" ? "not approved" : "suspended"}.
      </p>
      <p>Contact the store on WhatsApp for more details.</p>
    </div>
  );
}

/** The details the seller submitted, shown read-only whatever their approval status. */
function SubmittedDetails({ seller, onChange }: { seller: Seller; onChange: (seller: Seller) => void }) {
  const rows: Array<[string, string]> = [
    ["Business name", seller.businessName],
    ["Business address", seller.businessAddress],
    ["Email", seller.email],
    ["Bank", seller.bank.bankName],
    ["Account number", seller.bank.accountNumber],
    ["Account name", seller.bank.accountName],
    ["Applied on", new Date(seller.createdAt).toLocaleDateString("en-NG")],
  ];
  return (
    <div className="mt-6 space-y-4 border-t border-[#ECE8E1] pt-6">
      <p className="text-xs font-semibold tracking-wider text-[#6E6A63] uppercase">Your submitted details</p>
      <div className="relative h-44 w-full overflow-hidden rounded-xl bg-[#EFEDE8]">
        <Image
          src={seller.shopFrontImage.url}
          alt={seller.shopFrontImage.alt}
          fill
          sizes="(max-width: 640px) 100vw, 576px"
          className="object-cover"
        />
      </div>
      <ShopPhotoChanger seller={seller} onChange={onChange} />
      {seller.status === "approved" && <ShopLinkShare />}
      <dl className="grid gap-3 text-sm sm:grid-cols-2">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs font-semibold text-[#6E6A63]">{label}</dt>
            <dd className="text-[#111111]">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** Lets the seller replace the shop photo that appears on the landing page. */
function ShopPhotoChanger({ seller, onChange }: { seller: Seller; onChange: (seller: Seller) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    setSaved(false);
    setBusy(true);
    try {
      const image = await uploadShopFrontImage(file, seller.businessName);
      const updated = await updateMyShopPhoto({ publicId: image.publicId, url: image.url, alt: image.alt });
      onChange(updated);
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update your shop photo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      <label className="inline-flex h-10 cursor-pointer items-center rounded-full border border-[#D8D2C7] px-5 text-xs font-semibold text-[#111111] hover:bg-white">
        {busy ? "Uploading…" : "Change shop photo"}
        <input
          type="file"
          accept="image/*"
          className="sr-only"
          disabled={busy}
          onChange={(event) => void handleFile(event.target.files?.[0])}
        />
      </label>
      <p className="text-xs text-[#6E6A63]">This photo appears on the store&apos;s landing page.</p>
      {saved && <p className="text-xs font-semibold text-emerald-700">Shop photo updated.</p>}
      {error && (
        <p role="alert" className="text-xs text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

/** Copy the shop link, or open WhatsApp with the link ready to paste into a Status. */
function ShopLinkShare() {
  const [slug, setSlug] = useState<string | null | undefined>(undefined);
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    fetchMyShopSlug()
      .then((value) => {
        if (active) setSlug(value);
      })
      .catch(() => {
        if (active) setSlug(null);
      });
    return () => {
      active = false;
    };
  }, []);

  if (slug === undefined) return <p className="text-xs text-[#6E6A63]">Preparing your shop link…</p>;
  if (!slug) return <p className="text-xs text-[#6E6A63]">Your shop link appears once your shop is live.</p>;

  const link = `${window.location.origin}/seller/${slug}`;
  const message = `Shop with me on OgoBest Boutique: ${link}`;

  async function copyLink() {
    setFailed(false);
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setFailed(true);
    }
  }

  return (
    <div className="space-y-3 rounded-2xl border border-[#ECE8E1] bg-white p-4">
      <p className="text-xs font-semibold text-[#6E6A63]">Your shop link</p>
      <p className="break-all text-sm text-[#111111]">{link}</p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void copyLink()}
          className="h-10 rounded-full bg-[#111111] px-5 text-xs font-semibold text-white hover:bg-[#2A2A2A]"
        >
          {copied ? "Link copied" : "Copy shop link"}
        </button>
        <a
          href={`https://wa.me/?text=${encodeURIComponent(message)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-10 items-center rounded-full border border-[#D8D2C7] px-5 text-xs font-semibold text-[#111111] hover:bg-[#F7F5F2]"
        >
          Share on WhatsApp
        </a>
      </div>
      <p className="text-xs text-[#6E6A63]">
        WhatsApp does not let other apps post to your Status. Tap Share on WhatsApp, then send the message to your
        Status, or copy the link and paste it there yourself.
      </p>
      {failed && (
        <p role="alert" className="text-xs text-red-700">
          Could not copy. Select the link above and copy it manually.
        </p>
      )}
    </div>
  );
}
