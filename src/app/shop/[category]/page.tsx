import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CATEGORIES, STORE_INFO } from "@/lib/constants/store";
import { MOCK_PRODUCTS } from "@/data/mock-catalog";
import { ShopCatalogClient } from "@/components/shop/ShopCatalogClient";

export function generateStaticParams() {
  return CATEGORIES.map((cat) => ({ category: cat.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string }>;
}): Promise<Metadata> {
  const { category } = await params;
  const match = CATEGORIES.find((c) => c.slug === category);
  if (!match) {
    return { title: "Category Not Found" };
  }
  return {
    title: match.name,
    description: `${match.description} Available at ${STORE_INFO.name}, Enugu.`,
  };
}

export default async function CategoryShopPage({
  params,
}: {
  params: Promise<{ category: string }>;
}) {
  const { category } = await params;
  const match = CATEGORIES.find((c) => c.slug === category);
  if (!match) {
    notFound();
  }

  return (
    <ShopCatalogClient
      key={match.slug}
      products={MOCK_PRODUCTS}
      initialCategory={match.slug}
    />
  );
}
