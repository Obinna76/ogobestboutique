import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import { STORE_INFO } from "@/lib/constants/store";
import { StorefrontShell } from "@/components/layout/StorefrontShell";
import { PartnerRedirect } from "@/components/partner/PartnerRedirect";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  weight: ["500", "600", "700", "800"],
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  weight: ["400", "500", "600"],
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://ogobestboutique.com.ng";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: `${STORE_INFO.name} | Fashion, Shoes, Bags & Accessories across Nigeria`,
    template: `%s | ${STORE_INFO.name}`,
  },
  description: STORE_INFO.description,
  openGraph: {
    type: "website",
    locale: "en_NG",
    url: siteUrl,
    siteName: STORE_INFO.name,
    title: `${STORE_INFO.name} — Nigerian Fashion Boutique`,
    description: STORE_INFO.description,
    images: [
      {
        url: "/images/hero-outique.jpg",
        width: 1600,
        height: 837,
        alt: `${STORE_INFO.name} fashion lookbook`,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${STORE_INFO.name} — Nigerian Fashion Boutique`,
    description: STORE_INFO.description,
    images: ["/images/hero-outique.jpg"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ClothingStore",
    name: STORE_INFO.name,
    description: STORE_INFO.description,
    telephone: STORE_INFO.phoneDisplay,
    url: siteUrl,
    address: {
      "@type": "PostalAddress",
      streetAddress: STORE_INFO.address.street,
      addressLocality: STORE_INFO.address.city,
      addressRegion: STORE_INFO.address.state,
      postalCode: STORE_INFO.address.postalCode,
      addressCountry: "NG",
    },
    openingHoursSpecification: [
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: STORE_INFO.hours.days,
        opens: STORE_INFO.hours.opens,
        closes: STORE_INFO.hours.closes,
      },
    ],
  };

  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${plusJakarta.variable} ${inter.variable}`}
    >
      <body className="min-h-screen bg-surface text-ink antialiased">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <PartnerRedirect />
        <StorefrontShell>{children}</StorefrontShell>
      </body>
    </html>
  );
}
