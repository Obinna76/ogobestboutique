"use client";

import { optimizedImageUrl } from "@/lib/cloudinary/image";
import { ProductImage } from "@/components/shop/ProductImage";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Heart } from "lucide-react";
import type { Product } from "@/types/store";
import { formatNaira } from "@/lib/utils/currency";
import { getProductTotalStock, getUniqueColors } from "@/lib/utils/catalog";
import { useAccountStore } from "@/lib/store/account-store";

interface ProductCardProps {
  product: Product;
  showQuickSelect?: boolean;
}

export function ProductCard({
  product,
  showQuickSelect = false,
}: ProductCardProps) {
  const liked = useAccountStore((s) => s.likedIds.includes(product.id));
  const serverLikeTotal = useAccountStore((s) => s.countOverrides[product.id]);
  const toggleLike = useAccountStore((s) => s.toggleLike);
  const baseLikeTotal = (product.likeBoost ?? 0) + (product.likeCount ?? 0);
  const likeTotal = serverLikeTotal ?? baseLikeTotal;
  const [likePulse, setLikePulse] = useState(false);

  useEffect(() => {
    if (!likePulse) return;
    const timer = setTimeout(() => setLikePulse(false), 250);
    return () => clearTimeout(timer);
  }, [likePulse]);

  function handleLikeClick() {
    setLikePulse(true);
    toggleLike(product.id, baseLikeTotal);
  }

  const uniqueColors = getUniqueColors(product.variants);
  const [selectedColor, setSelectedColor] = useState<string>(
    uniqueColors[0]?.color ?? "",
  );

  const activeColorMeta = uniqueColors.find((c) => c.color === selectedColor);
  const imageIndex = activeColorMeta?.imageIndex ?? 0;
  const activeImage = product.images[imageIndex] ?? product.images[0];
  const totalStock = getProductTotalStock(product);

  return (
    <article className="group flex flex-col">
      <div className="relative aspect-[4/5] w-full overflow-hidden rounded-xl bg-[#E3DCCF]">
        <Link
          href={`/shop/product/${product.slug}`}
          className="block h-full w-full"
          aria-label={`View ${product.name}`}
        >
          <ProductImage
            src={optimizedImageUrl(activeImage?.url || "/images/placeholder-product.svg", 800)}
            alt={activeImage?.alt || product.name}
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
            className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
        </Link>

        {totalStock <= 0 && (
          <span className="absolute top-3 left-3 z-10 rounded-[4px] bg-[#111111]/85 px-2.5 py-1 text-[10px] font-semibold tracking-wider text-white uppercase">
            Sold Out
          </span>
        )}

        <button
          type="button"
          onClick={handleLikeClick}
          aria-label={
            liked ? `Unlike ${product.name}` : `Like ${product.name}`
          }
          aria-pressed={liked}
          className="absolute top-3 right-3 z-10 flex h-8 items-center gap-1 rounded-full bg-white/95 px-2.5 text-[#111111] shadow-xs transition hover:scale-105 active:scale-95"
        >
          <Heart
            className={`h-4 w-4 transition-transform duration-200 ease-out ${
              likePulse ? "scale-150" : "scale-100"
            } ${liked ? "fill-red-600 text-red-600" : "stroke-[1.75]"}`}
          />
          <span className="text-[11px] font-semibold tabular-nums">{likeTotal}</span>
        </button>
      </div>

      <div className="mt-3 flex flex-1 flex-col">
        <Link
          href={`/shop/product/${product.slug}`}
          className="block text-[13px] font-semibold text-[#111111] transition hover:text-[#6E6A63]"
        >
          {product.name}
        </Link>
        <div className="mt-0.5 flex items-center gap-2">
          <span className="text-[13px] font-medium text-[#6E6A63]">
            {formatNaira(product.priceKobo)}
          </span>
          {product.compareAtPriceKobo && (
            <span className="text-xs text-[#9E9990] line-through">
              {formatNaira(product.compareAtPriceKobo)}
            </span>
          )}
        </div>

        {uniqueColors.length > 0 && (
          <div className="mt-2 flex items-center gap-1.5">
            {uniqueColors.map((swatch) => {
              const isActive = selectedColor === swatch.color;
              return (
                <button
                  key={swatch.color}
                  type="button"
                  onClick={() => setSelectedColor(swatch.color)}
                  title={swatch.color}
                  aria-label={`Select color ${swatch.color}`}
                  className={`h-3 w-3 rounded-full border border-black/15 transition ${
                    isActive ? "ring-1 ring-[#111111] ring-offset-2" : ""
                  }`}
                  style={{ backgroundColor: swatch.colorHex }}
                />
              );
            })}
          </div>
        )}

        {showQuickSelect && (
          <div className="mt-3 pt-1">
            <Link
              href={`/shop/product/${product.slug}`}
              className="inline-flex w-full items-center justify-center rounded-[4px] bg-[#111111] px-4 py-2 text-[11px] font-semibold tracking-wider text-white uppercase transition hover:bg-[#2A2A2A]"
            >
              {totalStock > 0 ? "Select Size & Buy" : "View Details"}
            </Link>
          </div>
        )}
      </div>
    </article>
  );
}
