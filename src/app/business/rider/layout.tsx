import type { Metadata } from "next";

/** Makes the rider workspace installable: its own manifest, icon and iPhone title. */
export const metadata: Metadata = {
  manifest: "/business/rider/manifest.webmanifest",
  icons: {
    apple: "/icons/apple-touch-icon.png",
  },
  appleWebApp: {
    capable: true,
    title: "OgoBest Rider",
    statusBarStyle: "default",
  },
};

export default function RiderAppLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
