import type { Metadata } from "next";

/** Makes the collection workspace installable: its own manifest, icon and iPhone title. */
export const metadata: Metadata = {
  manifest: "/business/collection/manifest.webmanifest",
  icons: {
    apple: "/icons/apple-touch-icon.png",
  },
  appleWebApp: {
    capable: true,
    title: "OgoBest Collection",
    statusBarStyle: "default",
  },
};

export default function CollectionAppLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
