import type { MetadataRoute } from "next";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://ogobestboutique.com.ng";

/** Lets search engines index the shop, but not the private account, checkout, admin and seller pages. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/business", "/account", "/checkout", "/orders", "/track", "/rider", "/seller/orders", "/api/"],
    },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
