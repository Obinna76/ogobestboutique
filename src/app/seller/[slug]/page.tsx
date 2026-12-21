import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPublishedProducts } from "@/lib/data/products";
import { listApprovedShops, type PublicShop } from "@/lib/sellers/shops";
import { ProductCard } from "@/components/shop/ProductCard";
import { socialImageUrl } from "@/lib/cloudinary/image";
import { STORE_INFO } from "@/lib/constants/store";

export const revalidate = 300;

type Props = { params: Promise<{ slug: string }> };

/** The approved shop with this link name, or undefined. */
async function findShop(slug: string): Promise<PublicShop | undefined> {
  const shops = await listApprovedShops();
  return shops.find((shop) => shop.slug === slug);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const shop = await findShop((await params).slug);
  if (!shop) return { title: "Shop not found" };
  const description = `Shop ${shop.name} on ${STORE_INFO.name}.`;
  const image = { url: socialImageUrl(shop.imageUrl), width: 1200, height: 630, alt: shop.imageAlt || shop.name };
  return {
    title: shop.name,
    description,
    openGraph: { type: "website", title: shop.name, description, images: [image] },
    twitter: { card: "summary_large_image", title: shop.name, description, images: [image.url] },
  };
}

/** One seller's shop: their photo, name and every product they have published. */
export default async function SellerShopPage({ params }: Props) {
  const shop = await findShop((await params).slug);
  if (!shop) notFound();

  const products = (await getPublishedProducts()).filter((product) => product.sellerId === shop.id);

  return (
    <main className="bg-surface">
      <section className="border-b border-[#ECE8E1] bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 sm:flex-row sm:items-center sm:px-6 sm:py-12 lg:px-10">
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-[#EFEDE8] sm:w-64 sm:shrink-0">
            <Image
              src={shop.imageUrl}
              alt={shop.imageAlt || shop.name}
              fill
              priority
              sizes="(max-width: 640px) 100vw, 256px"
              className="object-cover"
            />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold tracking-[0.22em] text-[#6E6A63] uppercase">Seller shop</p>
            <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#111111] sm:text-4xl">{shop.name}</h1>
            {shop.location && <p className="mt-2 text-sm text-[#6E6A63]">{shop.location}</p>}
            <p className="mt-3 text-sm text-[#4D4942]">
              {products.length === 0
                ? "No products are listed yet."
                : `${products.length} ${products.length === 1 ? "item" : "items"} for sale`}
            </p>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-10">
        {products.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[#DED9D0] bg-white px-6 py-20 text-center">
            <p className="font-display text-xl font-bold text-[#111111]">Nothing here yet</p>
            <p className="mt-2 text-sm text-[#6E6A63]">Check back soon, or browse the whole store.</p>
            <Link
              href="/shop"
              className="mt-7 inline-flex h-11 items-center rounded-full bg-[#111111] px-7 text-sm font-semibold text-white transition hover:bg-[#2A2A2A]"
            >
              Shop now
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-6 sm:gap-y-10 lg:grid-cols-4">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
