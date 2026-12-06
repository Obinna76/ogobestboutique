import type { Metadata } from "next";
import Link from "next/link";
import {
  Accessibility,
  ArrowRight,
  Clock,
  ExternalLink,
  MapPin,
  MessageCircle,
  Phone,
  Sparkles,
  Store,
  Truck,
} from "lucide-react";
import { STORE_INFO } from "@/lib/constants/store";
import { buildWhatsAppUrl } from "@/lib/utils/whatsapp";

export const metadata: Metadata = {
  title: "Visit Us — Enugu Store",
  description: `Visit ${STORE_INFO.name} at ${STORE_INFO.address.full}. Open Monday to Saturday, 8:00 AM – 4:00 PM.`,
};

export default function VisitUsPage() {
  const whatsappUrl = buildWhatsAppUrl(
    "Hello OgoBest Boutique! I'd like directions or assistance with an order.",
  );
  const googleMapsUrl =
    "https://www.google.com/maps/search/?api=1&query=Ogbete+Main+Market+Holy+Ghost+Park+Enugu+400102";

  return (
    <main className="bg-surface">
      {/* Editorial Warm-Stone Header */}
      <section className="border-b border-[#ECE8E1] bg-[#F7F5F2] py-10 sm:py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-2 text-xs text-[#6E6A63]"
          >
            <Link href="/" className="hover:text-[#111111]">
              Home
            </Link>
            <span>/</span>
            <span className="font-medium text-[#111111]">Visit Us</span>
          </nav>

          <p className="mt-5 text-[11px] font-semibold tracking-[0.22em] text-[#6E6A63] uppercase">
            ENUGU FLAGSHIP BOUTIQUE
          </p>
          <h1 className="mt-2 font-sans text-3xl font-extrabold tracking-tight text-[#111111] uppercase sm:text-4xl">
            Visit {STORE_INFO.name}
          </h1>
          <p className="mt-2 max-w-xl text-xs leading-relaxed text-[#5D5952] sm:text-sm">
            Shop in person, collect your reserved online order for free, or
            message our team on WhatsApp for styling and sizing help.
          </p>
        </div>
      </section>

      {/* Main Content */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-10">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
          {/* Left Column: 2x2 Store Details & Services */}
          <div className="space-y-6 lg:col-span-6">
            <div className="rounded-2xl border border-[#ECE8E1] bg-surface p-6">
              <h2 className="font-sans text-base font-bold text-[#111111]">
                Store Information
              </h2>

              <div className="mt-5 grid gap-5 sm:grid-cols-2">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F7F5F2] text-[#111111]">
                    <MapPin className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-[11px] font-medium text-[#6E6A63] uppercase">
                      Address
                    </p>
                    <p className="mt-0.5 text-xs font-semibold leading-relaxed text-[#111111]">
                      {STORE_INFO.address.full}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F7F5F2] text-[#111111]">
                    <Clock className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-[11px] font-medium text-[#6E6A63] uppercase">
                      Opening Hours
                    </p>
                    <p className="mt-0.5 text-xs font-semibold leading-relaxed text-[#111111]">
                      Mon – Sat: 8:00 AM – 4:00 PM
                    </p>
                    <p className="text-[11px] text-[#6E6A63]">
                      Closed on Sundays
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F7F5F2] text-[#111111]">
                    <Phone className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-[11px] font-medium text-[#6E6A63] uppercase">
                      Phone &amp; WhatsApp
                    </p>
                    <a
                      href={STORE_INFO.phoneHref}
                      className="mt-0.5 block text-xs font-semibold text-[#111111] hover:underline"
                    >
                      {STORE_INFO.phoneDisplay}
                    </a>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F7F5F2] text-[#111111]">
                    <Accessibility className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-[11px] font-medium text-[#6E6A63] uppercase">
                      Highlights
                    </p>
                    <p className="mt-0.5 text-xs font-semibold leading-relaxed text-[#111111]">
                      Women-owned · Wheelchair-friendly entrance
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap gap-3 border-t border-[#ECE8E1] pt-5">
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-full bg-[#111111] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#2A2A2A]"
                >
                  <MessageCircle className="h-4 w-4" />
                  Chat on WhatsApp
                </a>
                <a
                  href={STORE_INFO.phoneHref}
                  className="inline-flex items-center gap-2 rounded-full border border-[#DED9D0] px-5 py-2.5 text-xs font-semibold text-[#111111] transition hover:border-[#111111]"
                >
                  <Phone className="h-3.5 w-3.5" />
                  Call Store
                </a>
                <a
                  href={googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-full border border-[#DED9D0] px-5 py-2.5 text-xs font-semibold text-[#111111] transition hover:border-[#111111]"
                >
                  Open in Maps
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>

            {/* Services Card */}
            <div className="rounded-2xl border border-[#ECE8E1] bg-[#F7F5F2] p-6">
              <h2 className="font-sans text-base font-bold text-[#111111]">
                Shopping &amp; Pickup Services
              </h2>
              <div className="mt-4 space-y-3.5">
                <div className="flex items-start gap-3">
                  <Store className="mt-0.5 h-4 w-4 shrink-0 text-[#111111]" />
                  <div>
                    <p className="text-xs font-bold text-[#111111]">
                      In-Store Shopping &amp; Free Order Pickup
                    </p>
                    <p className="mt-0.5 text-xs text-[#5D5952]">
                      Reserve your exact size &amp; color online and pick up at
                      Ogbete Main Market with zero delivery fee.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Truck className="mt-0.5 h-4 w-4 shrink-0 text-[#111111]" />
                  <div>
                    <p className="text-xs font-bold text-[#111111]">
                      Enugu &amp; Nationwide Delivery
                    </p>
                    <p className="mt-0.5 text-xs text-[#5D5952]">
                      Same-day/next-day Enugu rider dispatch and tracked
                      interstate waybills across Nigeria.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#111111]" />
                  <div>
                    <p className="text-xs font-bold text-[#111111]">
                      5 Curated Collections
                    </p>
                    <p className="mt-0.5 text-xs text-[#5D5952]">
                      Women&apos;s Wear, Men&apos;s Wear, Shoes, Bags, and
                      Accessories stocked in store and online.
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-6">
                <Link
                  href="/shop"
                  className="inline-flex items-center gap-2 text-xs font-bold text-[#111111] underline-offset-4 hover:underline"
                >
                  Browse Online Store
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>

          {/* Right Column: Interactive Map Frame */}
          <div className="overflow-hidden rounded-2xl border border-[#ECE8E1] bg-[#F7F5F2] lg:col-span-6">
            <div className="aspect-[4/3] w-full bg-[#ECE8E1]">
              <iframe
                title="OgoBest Boutique location at Ogbete Main Market, Holy Ghost Park, Enugu"
                src="https://www.google.com/maps?q=Ogbete+Main+Market,+Holy+Ghost+Park,+Enugu+400102&output=embed"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                className="h-full w-full border-0"
              />
            </div>
            <div className="p-6">
              <p className="text-xs font-bold text-[#111111] uppercase">
                Finding Us at Holy Ghost Park
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-[#5D5952]">
                Located at Ogbete Main Market near Holy Ghost Park, Enugu
                400102. Call or message{" "}
                <a
                  href={STORE_INFO.phoneHref}
                  className="font-semibold text-[#111111] underline"
                >
                  {STORE_INFO.phoneDisplay}
                </a>{" "}
                when you arrive for quick pickup assistance.
              </p>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
