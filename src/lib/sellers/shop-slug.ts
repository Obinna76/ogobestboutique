/** Words a shop may not use as its link, because /seller already has pages with these names. */
const RESERVED = new Set(["orders"]);

/** "Ada's Styles & Co." -> "adas-styles-co" */
export function slugifyShopName(name: string): string {
  const slug = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "shop";
}

/**
 * Gives every shop a unique link name. Shops are taken in order of their id so the
 * same shop keeps the same link; a repeated name gets "-2", "-3", and so on.
 */
export function assignShopSlugs<T extends { id: string; name: string }>(shops: T[]): Array<T & { slug: string }> {
  const used = new Set<string>();
  return [...shops]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((shop) => {
      const base = slugifyShopName(shop.name);
      const start = RESERVED.has(base) ? `${base}-shop` : base;
      let slug = start;
      for (let n = 2; used.has(slug); n++) slug = `${start}-${n}`;
      used.add(slug);
      return { ...shop, slug };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}
