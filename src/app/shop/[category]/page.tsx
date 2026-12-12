import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CATEGORIES, STORE_INFO } from "@/lib/constants/store";
import { getPublishedProducts } from "@/lib/data/products";
import { ShopCatalogClient } from "@/components/shop/ShopCatalogClient";

export const revalidate = 300;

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
    description: `${match.description} Available at ${STORE_INFO.name} across Nigeria.`,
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

  const products = await getPublishedProducts();

  return (
    <ShopCatalogClient
      key={match.slug}
      products={products}
      initialCategory={match.slug}
    />
  );
}
