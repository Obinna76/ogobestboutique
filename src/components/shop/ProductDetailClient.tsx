"use client";

import Link from "next/link";
import { ProductImage } from "@/components/shop/ProductImage";
import { useMemo, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  MapPin,
  MessageCircle,
  Minus,
  Package,
  Plus,
  ShoppingBag,
  Truck,
} from "lucide-react";
import { CATEGORIES, STORE_INFO } from "@/lib/constants/store";
import { useCartStore } from "@/lib/store/cart-store";
import { useAccountStore } from "@/lib/store/account-store";
import { stateName } from "@/lib/constants/nigeria-states";
import { FALLBACK_DEFAULTS } from "@/lib/collection/fees";
import { previewDeliveryFeeKobo, useDeliveryTable } from "@/lib/collection/client";
import {
  findVariant,
  getUniqueColors,
  getUniqueSizes,
  productStateId,
} from "@/lib/utils/catalog";
import { formatNaira } from "@/lib/utils/currency";
import { buildProductWhatsAppUrl } from "@/lib/utils/whatsapp";
import type { Product } from "@/types/store";
import { ProductCard } from "@/components/shop/ProductCard";

interface ProductDetailClientProps {
  product: Product;
  relatedProducts: Product[];
}

export function ProductDetailClient({
  product,
  relatedProducts,
}: ProductDetailClientProps) {
  const addItem = useCartStore((state) => state.addItem);
  const savedStateId = useAccountStore((s) => s.profile?.state ?? "");
  const deliveryTable = useDeliveryTable();
  const productFeeKobo = previewDeliveryFeeKobo(deliveryTable, savedStateId, [productStateId(product)]);

  const uniqueColors = useMemo(
    () => getUniqueColors(product.variants),
    [product.variants],
  );
  const uniqueSizes = useMemo(
    () => getUniqueSizes(product.variants),
    [product.variants],
  );

  // Pick initial in-stock variant when available
  const firstInStock =
    product.variants.find((v) => v.stock > 0) ?? product.variants[0];

  const [selectedColor, setSelectedColor] = useState<string>(
    firstInStock?.color ?? uniqueColors[0]?.color ?? "",
  );
  const [selectedSize, setSelectedSize] = useState<string>(
    firstInStock?.size ?? uniqueSizes[0] ?? "",
  );
  const [activeImageIndex, setActiveImageIndex] = useState<number>(
    firstInStock?.imageIndex ?? 0,
  );
  const photoRef = useRef<HTMLDivElement>(null);
  const [quantity, setQuantity] = useState<number>(1);
  const [addedFeedback, setAddedFeedback] = useState(false);
  const [descOpen, setDescOpen] = useState(true);
  const [shippingOpen, setShippingOpen] = useState(true);

  const activeVariant = findVariant(
    product.variants,
    selectedSize,
    selectedColor,
  );

  const activePriceKobo =
    activeVariant?.priceOverrideKobo ?? product.priceKobo;
  const variantStock = activeVariant?.stock ?? 0;
  const isAvailable = Boolean(activeVariant && variantStock > 0);

  const categoryInfo = CATEGORIES.find((c) => c.slug === product.category);
  const displayImage =
    product.images[activeImageIndex] ?? product.images[0];

  function showPrevImage() {
    if (product.images.length === 0) return;
    setActiveImageIndex(
      (activeImageIndex - 1 + product.images.length) % product.images.length,
    );
  }

  function showNextImage() {
    if (product.images.length === 0) return;
    setActiveImageIndex((activeImageIndex + 1) % product.images.length);
  }

  function handleColorSelect(color: string, imageIndex?: number) {
    setSelectedColor(color);
    setQuantity(1);
    if (
      typeof imageIndex === "number" &&
      imageIndex >= 0 &&
      imageIndex < product.images.length
    ) {
      setActiveImageIndex(imageIndex);
    }

    // On small screens the photo sits above the color row; bring it into view
    // so the user sees the color they picked.
    const photo = photoRef.current;
    if (photo && window.matchMedia("(max-width: 1023px)").matches) {
      const rect = photo.getBoundingClientRect();
      const fullyVisible = rect.top >= 0 && rect.bottom <= window.innerHeight;
      if (!fullyVisible) {
        photo.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }

    // Keep current size if it has stock in the new color; otherwise pick first in-stock size for this color
    const currentCombo = findVariant(product.variants, selectedSize, color);
    if (!currentCombo || currentCombo.stock <= 0) {
      const fallback = product.variants.find(
        (v) => v.color === color && v.stock > 0,
      );
      if (fallback) {
        setSelectedSize(fallback.size);
      }
    }
  }

  function handleSizeSelect(size: string) {
    setSelectedSize(size);
    setQuantity(1);
  }

  function handleAddToBag() {
    if (!activeVariant || variantStock <= 0) return;
    addItem({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      originState: productStateId(product),
      imageUrl: displayImage?.url || "/images/placeholder-product.svg",
      sku: activeVariant.sku,
      size: activeVariant.size,
      color: activeVariant.color,
      colorHex: activeVariant.colorHex,
      unitPriceKobo: activePriceKobo,
      quantity,
      maxStock: variantStock,
    });
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 1800);
  }

  const whatsappUrl = buildProductWhatsAppUrl({
    productName: product.name,
    priceKobo: activePriceKobo,
    size: selectedSize,
    color: selectedColor,
  });

  return (
    <main className="bg-surface">
      {/* Subtle Top Breadcrumb Band */}
      <div className="border-b border-[#ECE8E1] bg-[#F7F5F2] py-4">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
          <nav
            aria-label="Breadcrumb"
            className="flex flex-wrap items-center gap-2 text-xs text-[#6E6A63]"
          >
            <Link href="/" className="transition hover:text-[#111111]">
              Home
            </Link>
            <span>/</span>
            <Link href="/shop" className="transition hover:text-[#111111]">
              Shop
            </Link>
            {categoryInfo && (
              <>
                <span>/</span>
                <Link
                  href={`/shop/${categoryInfo.slug}`}
                  className="transition hover:text-[#111111]"
                >
                  {categoryInfo.name}
                </Link>
              </>
            )}
            <span>/</span>
            <span className="font-medium text-[#111111]">{product.name}</span>
          </nav>
        </div>
      </div>

      {/* Main Product Section */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-10">
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-14">
          {/* Left: Gallery */}
          <div className="lg:col-span-6">
            <div
              ref={photoRef}
              className="group relative aspect-[4/5] w-full scroll-mt-24 overflow-hidden rounded-2xl bg-[#E3DCCF]"
            >
              <ProductImage
                src={displayImage?.url || "/images/placeholder-product.svg"}
                alt={displayImage?.alt || product.name}
                priority
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover"
              />

              {product.images.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={showPrevImage}
                    aria-label="Previous image"
                    className="absolute top-1/2 left-3 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-[#DED9D0] bg-white/90 text-[#111111] shadow-sm transition hover:bg-white lg:opacity-0 lg:group-hover:opacity-100 lg:focus-visible:opacity-100"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={showNextImage}
                    aria-label="Next image"
                    className="absolute top-1/2 right-3 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-[#DED9D0] bg-white/90 text-[#111111] shadow-sm transition hover:bg-white lg:opacity-0 lg:group-hover:opacity-100 lg:focus-visible:opacity-100"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </>
              )}
            </div>

            {product.images.length > 1 && (
              <div className="mt-3.5 grid grid-cols-4 gap-3">
                {product.images.map((img, idx) => {
                  const isActive = idx === activeImageIndex;
                  return (
                    <button
                      key={img.publicId || idx}
                      type="button"
                      onClick={() => setActiveImageIndex(idx)}
                      className={`relative aspect-[4/5] overflow-hidden rounded-lg bg-[#E3DCCF] transition ${
                        isActive
                          ? "ring-2 ring-[#111111] ring-offset-2"
                          : "opacity-75 hover:opacity-100"
                      }`}
                    >
                      <ProductImage
                        src={img.url}
                        alt={img.alt}
                        sizes="120px"
                        className="object-cover"
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: Variant Picker & Actions */}
          <div className="flex flex-col lg:col-span-6">
            {categoryInfo && (
              <Link
                href={`/shop/${categoryInfo.slug}`}
                className="text-[11px] font-semibold tracking-[0.2em] text-[#6E6A63] uppercase transition hover:text-[#111111]"
              >
                {categoryInfo.name}
              </Link>
            )}

            <h1 className="mt-2 font-sans text-2xl font-extrabold tracking-tight text-[#111111] sm:text-3xl">
              {product.name}
            </h1>

            <div className="mt-3 flex items-baseline gap-3">
              <span className="text-xl font-bold text-[#111111]">
                {formatNaira(activePriceKobo)}
              </span>
              {product.compareAtPriceKobo && (
                <span className="text-sm text-[#9E9990] line-through">
                  {formatNaira(product.compareAtPriceKobo)}
                </span>
              )}
            </div>

            <p className="mt-4 text-sm leading-relaxed text-[#5D5952]">
              {product.description}
            </p>

            {/* Color Selector */}
            {uniqueColors.length > 0 && (
              <div className="mt-7 border-t border-[#ECE8E1] pt-6">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold tracking-wider text-[#111111] uppercase">
                    Color:{" "}
                    <span className="font-normal text-[#6E6A63]">
                      {selectedColor}
                    </span>
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2.5">
                  {uniqueColors.map((swatch) => {
                    const isActive = selectedColor === swatch.color;
                    const colorHasStock = product.variants.some(
                      (v) => v.color === swatch.color && v.stock > 0,
                    );
                    return (
                      <button
                        key={swatch.color}
                        type="button"
                        onClick={() =>
                          handleColorSelect(swatch.color, swatch.imageIndex)
                        }
                        title={swatch.color}
                        aria-label={`Select color ${swatch.color}`}
                        className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                          isActive
                            ? "border-[#111111] bg-[#F7F5F2] text-[#111111]"
                            : "border-[#DED9D0] bg-white text-[#111111] hover:border-[#111111]"
                        } ${!colorHasStock ? "opacity-50" : ""}`}
                      >
                        <span
                          className="h-3.5 w-3.5 rounded-full border border-black/15"
                          style={{ backgroundColor: swatch.colorHex }}
                        />
                        {swatch.color}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Size Selector (evaluated against selected Color) */}
            {uniqueSizes.length > 0 && (
              <div className="mt-6">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold tracking-wider text-[#111111] uppercase">
                    Size:{" "}
                    <span className="font-normal text-[#6E6A63]">
                      {selectedSize}
                    </span>
                  </span>

                  {activeVariant ? (
                    variantStock > 3 ? (
                      <span className="font-medium text-emerald-700">
                        In stock ({variantStock} available)
                      </span>
                    ) : variantStock > 0 ? (
                      <span className="font-medium text-amber-700">
                        Only {variantStock} left
                      </span>
                    ) : (
                      <span className="font-medium text-rose-700">
                        Out of stock in {selectedColor}
                      </span>
                    )
                  ) : (
                    <span className="font-medium text-[#6E6A63]">
                      Unavailable in {selectedColor}
                    </span>
                  )}
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  {uniqueSizes.map((size) => {
                    const combo = findVariant(
                      product.variants,
                      size,
                      selectedColor,
                    );
                    const comboInStock = Boolean(combo && combo.stock > 0);
                    const isActive = selectedSize === size;

                    return (
                      <button
                        key={size}
                        type="button"
                        disabled={!combo}
                        onClick={() => handleSizeSelect(size)}
                        className={`min-w-12 rounded-[4px] border px-4 py-2 text-xs font-semibold transition ${
                          isActive
                            ? "border-[#111111] bg-[#111111] text-white"
                            : comboInStock
                              ? "border-[#DED9D0] bg-white text-[#111111] hover:border-[#111111]"
                              : "border-[#ECE8E1] bg-[#F7F5F2] text-[#9E9990] line-through"
                        } disabled:cursor-not-allowed disabled:opacity-40`}
                      >
                        {size}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Quantity + Add to Bag + WhatsApp */}
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <div className="inline-flex h-12 items-center justify-between rounded-[4px] border border-[#DED9D0] px-2 sm:w-32">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  disabled={!isAvailable || quantity <= 1}
                  className="flex h-8 w-8 items-center justify-center text-[#111111] hover:bg-[#F7F5F2] disabled:opacity-35"
                  aria-label="Decrease quantity"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="text-sm font-semibold text-[#111111]">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setQuantity((q) => Math.min(variantStock, q + 1))
                  }
                  disabled={!isAvailable || quantity >= variantStock}
                  className="flex h-8 w-8 items-center justify-center text-[#111111] hover:bg-[#F7F5F2] disabled:opacity-35"
                  aria-label="Increase quantity"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>

              <button
                type="button"
                disabled={!isAvailable}
                onClick={handleAddToBag}
                className="inline-flex h-12 w-full shrink-0 items-center justify-center gap-2 rounded-[4px] bg-[#111111] px-6 text-xs font-semibold tracking-wider text-white uppercase transition hover:bg-[#2A2A2A] disabled:cursor-not-allowed disabled:bg-[#9E9990] sm:w-auto sm:flex-1"
              >
                {addedFeedback ? (
                  <>
                    <Check className="h-4 w-4" />
                    Added to Bag
                  </>
                ) : isAvailable ? (
                  <>
                    <ShoppingBag className="h-4 w-4" />
                    Add to Bag — {formatNaira(activePriceKobo * quantity)}
                  </>
                ) : (
                  "Out of Stock"
                )}
              </button>
            </div>

            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-flex h-11 w-full items-center justify-center gap-2 rounded-[4px] border border-[#111111]/40 bg-transparent px-5 text-xs font-semibold tracking-wide text-[#111111] transition hover:border-[#111111] hover:bg-[#F7F5F2]"
            >
              <MessageCircle className="h-4 w-4" />
              Order or Ask on WhatsApp ({STORE_INFO.phoneDisplay})
            </a>

            {/* Accordion Cards matching attached Phase 4 design language */}
            <div className="mt-8 space-y-3">
              {/* Description & Fit Card */}
              <div className="rounded-2xl border border-[#ECE8E1] bg-surface">
                <button
                  type="button"
                  onClick={() => setDescOpen((prev) => !prev)}
                  className="flex w-full items-center justify-between px-5 py-4 text-left"
                >
                  <span className="text-xs font-bold text-[#111111] sm:text-sm">
                    Description &amp; Details
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-[#6E6A63] transition-transform ${
                      descOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {descOpen && (
                  <div className="border-t border-[#ECE8E1] px-5 py-4 text-xs leading-relaxed text-[#5D5952]">
                    <p>{product.description}</p>
                    {activeVariant && (
                      <p className="mt-2.5 text-[11px] text-[#6E6A63]">
                        Selected SKU:{" "}
                        <span className="font-mono font-semibold text-[#111111]">
                          {activeVariant.sku}
                        </span>
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Delivery & Pickup 2x2 Icon Grid Card */}
              <div className="rounded-2xl border border-[#ECE8E1] bg-surface">
                <button
                  type="button"
                  onClick={() => setShippingOpen((prev) => !prev)}
                  className="flex w-full items-center justify-between px-5 py-4 text-left"
                >
                  <span className="text-xs font-bold text-[#111111] sm:text-sm">
                    Delivery &amp; Pickup
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-[#6E6A63] transition-transform ${
                      shippingOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {shippingOpen && (
                  <div className="grid gap-4 border-t border-[#ECE8E1] px-5 py-4 sm:grid-cols-2">
                    <div className="flex items-start gap-2.5">
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#111111]" />
                      <div>
                        <p className="text-[11px] text-[#6E6A63]">
                          In-Store Pickup
                        </p>
                        <p className="text-xs font-semibold text-[#111111]">
                          Free · Alaba Market, Lagos (head office) or Ogbete Main Market, Enugu
                        </p>
                      </div>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <Package className="mt-0.5 h-4 w-4 shrink-0 text-[#111111]" />
                      <div>
                        <p className="text-[11px] text-[#6E6A63]">
                          Delivery fee{savedStateId ? ` to ${stateName(savedStateId)}` : ""}
                        </p>
                        <p className="text-xs font-semibold text-[#111111]">
                          {productFeeKobo != null
                            ? formatNaira(productFeeKobo)
                            : `${formatNaira(FALLBACK_DEFAULTS.sameStateKobo)} same state · ${formatNaira(FALLBACK_DEFAULTS.otherStateKobo)} other states`}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <Truck className="mt-0.5 h-4 w-4 shrink-0 text-[#111111]" />
                      <div>
                        <p className="text-[11px] text-[#6E6A63]">
                          Delivery to any Nigerian state
                        </p>
                        <p className="text-xs font-semibold text-[#111111]">
                          {savedStateId ? "Timing confirmed at checkout" : "Choose your state at checkout"}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <ShoppingBag className="mt-0.5 h-4 w-4 shrink-0 text-[#111111]" />
                      <div>
                        <p className="text-[11px] text-[#6E6A63]">Payment</p>
                        <p className="text-xs font-semibold text-[#111111]">
                          Paystack, Transfer, Pickup
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <section className="border-t border-[#ECE8E1] bg-surface py-14">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
            <div className="flex items-end justify-between">
              <div>
                <p className="text-[11px] font-semibold tracking-[0.2em] text-[#6E6A63] uppercase">
                  YOU MAY ALSO LIKE
                </p>
                <h2 className="mt-1 font-sans text-2xl font-extrabold text-[#111111]">
                  More From OgoBest Boutique
                </h2>
              </div>
              <Link
                href="/shop"
                className="text-xs font-semibold text-[#111111] underline-offset-4 hover:underline"
              >
                View All →
              </Link>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
              {relatedProducts.map((item) => (
                <ProductCard key={item.id} product={item} showQuickSelect />
              ))}
            </div>
          </div>
        </section>
      )}
    </main>
  );
}
