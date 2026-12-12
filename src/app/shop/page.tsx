import type { Metadata } from "next";
import { CATEGORIES, STORE_INFO } from "@/lib/constants/store";
import { getPublishedProducts } from "@/lib/data/products";
import type { CategorySlug } from "@/types/store";
import type { CatalogSortOption } from "@/lib/utils/catalog";
import { ShopCatalogClient } from "@/components/shop/ShopCatalogClient";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Shop All Styles",
  description: `Shop women's wear, men's wear, shoes, bags, and accessories from ${STORE_INFO.name} across Nigeria.`,
};

function isValidCategory(value: string | undefined): value is CategorySlug {
  return CATEGORIES.some((c) => c.slug === value);
}

function isValidSort(value: string | undefined): value is CatalogSortOption {
  return (
    value === "featured" ||
    value === "newest" ||
    value === "price-asc" ||
    value === "price-desc"
  );
}

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const resolved = await searchParams;
  const rawCategory =
    typeof resolved.category === "string" ? resolved.category : undefined;
  const rawQuery = typeof resolved.q === "string" ? resolved.q : "";
  const rawSort = typeof resolved.sort === "string" ? resolved.sort : undefined;

  const initialCategory: CategorySlug | "all" = isValidCategory(rawCategory)
    ? rawCategory
    : "all";
  const initialSort: CatalogSortOption = isValidSort(rawSort)
    ? rawSort
    : "featured";

  const products = await getPublishedProducts();

  return (
    <ShopCatalogClient
      key={`${initialCategory}-${rawQuery}`}
      products={products}
      initialCategory={initialCategory}
      initialQuery={rawQuery}
      initialSort={initialSort}
    />
  );
}
