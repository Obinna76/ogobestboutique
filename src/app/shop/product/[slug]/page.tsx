import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getPublishedProductBySlug,
  getPublishedProducts,
} from "@/lib/data/products";
import { STORE_INFO } from "@/lib/constants/store";
import { formatNaira } from "@/lib/utils/currency";
import { ProductDetailClient } from "@/components/shop/ProductDetailClient";

export const revalidate = 300;

export async function generateStaticParams() {
  const products = await getPublishedProducts();
  return products.map((product) => ({ slug: product.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await getPublishedProductBySlug(slug);
  if (!product) {
    return { title: "Product Not Found" };
  }
  return {
    title: product.name,
    description: `${product.name} (${formatNaira(product.priceKobo)}) — ${product.description}`,
    openGraph: {
      title: `${product.name} | ${STORE_INFO.name}`,
      description: product.description,
      images: product.images[0]?.url ? [product.images[0].url] : undefined,
    },
  };
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = await getPublishedProductBySlug(slug);
  if (!product) {
    notFound();
  }

  const allProducts = await getPublishedProducts();
  const sameCategory = allProducts.filter(
    (p) => p.id !== product.id && p.category === product.category,
  );
  const others = allProducts.filter(
    (p) => p.id !== product.id && p.category !== product.category,
  );
  const relatedProducts = [...sameCategory, ...others].slice(0, 4);

  return (
    <ProductDetailClient product={product} relatedProducts={relatedProducts} />
  );
}
