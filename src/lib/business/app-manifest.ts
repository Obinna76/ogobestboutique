import type { MetadataRoute } from "next";

/** The three business workspaces that can be installed as apps. */
export type BusinessAppType = "rider" | "seller" | "collection";

const APP_NAMES: Record<BusinessAppType, string> = {
  rider: "OgoBest Rider",
  seller: "OgoBest Seller",
  collection: "OgoBest Collection",
};

/**
 * Web app manifest for one business workspace. The scope stays inside /business/ so that the
 * profile and other business pages open inside the installed app instead of in the browser.
 */
export function businessManifest(type: BusinessAppType): MetadataRoute.Manifest {
  const name = APP_NAMES[type];
  const start = `/business/${type}`;
  return {
    id: start,
    name,
    short_name: name,
    description: "OgoBest Business workspace.",
    start_url: start,
    scope: "/business/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#F7F5F2",
    theme_color: "#111111",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

export function manifestResponse(type: BusinessAppType): Response {
  return new Response(JSON.stringify(businessManifest(type)), {
    headers: {
      "Content-Type": "application/manifest+json",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
