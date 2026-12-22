import Image from "next/image";
import Link from "next/link";
import { Accessibility, Clock, MapPin, MessageCircle, Phone } from "lucide-react";
import { CATEGORIES, STORE_INFO } from "@/lib/constants/store";
import { buildWhatsAppUrl } from "@/lib/utils/whatsapp";
import { NewsletterBand } from "@/components/layout/NewsletterBand";

export function Footer() {
  const whatsappHref = buildWhatsAppUrl(
    "Hello OgoBest Boutique! I'd like to ask about your available styles.",
  );

  return (
    <footer className="bg-surface">
      {/* Newsletter Band (hidden for signed-in customers) */}
      <NewsletterBand />

      {/* Store Details & Links */}
      <div className="border-t border-[#ECE8E1] bg-canvas">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-2 lg:grid-cols-4 lg:px-10">
          <div className="lg:col-span-2">
            <Link href="/" className="inline-flex text-ink" aria-label="OgoBest Boutique Home">
              <Image
                src="/images/logo.webp"
                alt="OgoBest Boutique"
                width={1024}
                height={1024}
                className="h-20 w-auto"
              />
            </Link>
            <p className="mt-3 max-w-md text-xs leading-relaxed text-ink-muted sm:text-sm">
              {STORE_INFO.description}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border-subtle bg-surface px-3 py-1 text-[11px] font-medium text-ink">
                Unisex boutique
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border-subtle bg-surface px-3 py-1 text-[11px] font-medium text-ink">
                <Accessibility className="h-3.5 w-3.5" />
                Wheelchair-friendly entrance
              </span>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-bold tracking-[0.12em] uppercase text-ink">
              Shop Categories
            </h3>
            <ul className="mt-3 space-y-2 text-xs text-ink-muted sm:text-sm">
              {CATEGORIES.map((category) => (
                <li key={category.slug}>
                  <Link
                    href={`/shop?category=${category.slug}`}
                    className="transition hover:text-ink"
                  >
                    {category.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold tracking-[0.12em] uppercase text-ink">
              Visit &amp; Contact
            </h3>
            <ul className="mt-3 space-y-2.5 text-xs text-ink-muted sm:text-sm">
              <li className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink" />
                <span>{STORE_INFO.address.full}</span>
              </li>
              <li className="flex items-start gap-2">
                <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink" />
                <span>{STORE_INFO.hours.summary}</span>
              </li>
              <li className="flex items-center gap-2">
                <Phone className="h-3.5 w-3.5 shrink-0 text-ink" />
                <a href={STORE_INFO.phoneHref} className="hover:text-ink">
                  {STORE_INFO.phoneDisplay}
                </a>
              </li>
              <li>
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-semibold text-ink hover:underline"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  Chat on WhatsApp
                </a>
              </li>
              <li>
                <Link href="/offers" className="hover:text-ink">
                  Offers
                </Link>
              </li>
              <li className="pt-1">
                <Link
                  href="/track"
                  className="font-semibold text-ink hover:underline"
                >
                  Track Your Order →
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-[#E6E1D8] px-4 py-5 text-center text-xs text-ink-muted">
          <nav aria-label="Policies" className="mb-2 flex flex-wrap justify-center gap-x-5 gap-y-2">
            <Link href="/privacy" className="hover:text-ink">Privacy Policy</Link>
            <Link href="/terms" className="hover:text-ink">Terms of Use</Link>
            <Link href="/returns" className="hover:text-ink">Returns &amp; Refunds</Link>
          </nav>
          © {new Date().getFullYear()} {STORE_INFO.name}. Lagos & Enugu, Nigeria.
        </div>
      </div>
    </footer>
  );
}
