"use client";

import { useEffect, useState } from "react";
import { Check, Copy, MessageCircle } from "lucide-react";
import { fetchMyShopSlug } from "@/lib/sellers/client";
import { DashCard } from "@/components/ui/dashboard-cards";

/**
 * The seller's public shop link with copy and WhatsApp share actions.
 * Shows the link only once the shop is live; the link is built from the page's own origin.
 */
export function ShopLinkShare() {
  const [slug, setSlug] = useState<string | null | undefined>(undefined);
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    fetchMyShopSlug()
      .then((value) => active && setSlug(value))
      .catch(() => active && setSlug(null));
    return () => {
      active = false;
    };
  }, []);

  return (
    <DashCard title="Your shop link">
      {slug === undefined && <p className="text-sm text-[#6E6A63]">Loading your link…</p>}
      {slug === null && <p className="text-sm text-[#6E6A63]">Your shop link appears once your shop is approved and live.</p>}
      {slug && <ShareBody link={`${window.location.origin}/seller/${slug}`} copied={copied} failed={failed} onCopy={setCopied} onFail={setFailed} />}
    </DashCard>
  );
}

function ShareBody({
  link,
  copied,
  failed,
  onCopy,
  onFail,
}: {
  link: string;
  copied: boolean;
  failed: boolean;
  onCopy: (value: boolean) => void;
  onFail: (value: boolean) => void;
}) {
  const message = `Shop with me on OgoBest Boutique: ${link}`;

  async function copyLink() {
    onFail(false);
    try {
      await navigator.clipboard.writeText(link);
      onCopy(true);
      setTimeout(() => onCopy(false), 2000);
    } catch {
      onFail(true);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 rounded-full border border-[#E6E1D8] bg-[#FBFAF7] py-1.5 pl-4 pr-1.5">
        <p className="min-w-0 flex-1 truncate text-sm text-[#111111]">{link}</p>
        <button
          type="button"
          onClick={() => void copyLink()}
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-[#111111] px-4 text-xs font-semibold text-white transition hover:bg-[#2A2A2A]"
        >
          {copied ? <Check className="h-3.5 w-3.5" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <a
          href={`https://wa.me/?text=${encodeURIComponent(message)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-10 items-center gap-2 rounded-full bg-[#25D366]/15 px-5 text-xs font-semibold text-[#0B6B3A] transition hover:bg-[#25D366]/25"
        >
          <MessageCircle className="h-4 w-4" aria-hidden />
          Share on WhatsApp
        </a>
        <p className="text-xs leading-relaxed text-[#6E6A63]">
          WhatsApp does not let apps post to your Status. Share the link there, or paste it into your Status yourself.
        </p>
      </div>

      {failed && (
        <p role="alert" className="text-xs text-red-700">
          Could not copy. Select the link and copy it manually.
        </p>
      )}
    </div>
  );
}
