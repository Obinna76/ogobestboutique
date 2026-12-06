import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MOCK_PRODUCTS } from "@/data/mock-catalog";
import { STORE_INFO } from "@/lib/constants/store";
import { formatNaira } from "@/lib/utils/currency";
import { ProductDetailClient } from "@/components/shop/ProductDetailClient";

export function generateStaticParams() {
  return MOCK_PRODUCTS.map((product) => ({ slug: product.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = MOCK_PRODUCTS.find((p) => p.slug === slug);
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
  const product = MOCK_PRODUCTS.find((p) => p.slug === slug);
  if (!product) {
    notFound();
  }

  const sameCategory = MOCK_PRODUCTS.filter(
    (p) => p.id !== product.id && p.category === product.category,
  );
  const others = MOCK_PRODUCTS.filter(
    (p) => p.id !== product.id && p.category !== product.category,
  );
  const relatedProducts = [...sameCategory, ...others].slice(0, 4);

  return (
    <ProductDetailClient product={product} relatedProducts={relatedProducts} />
  );
}
