"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { CATEGORIES } from "@/lib/constants/store";
import { stateName } from "@/lib/constants/nigeria-states";
import { useAccountStore } from "@/lib/store/account-store";
import {
  filterAndSortProducts,
  getUniqueColors,
  getUniqueSizes,
  type CatalogSortOption,
} from "@/lib/utils/catalog";
import type { CategorySlug, Product } from "@/types/store";
import { ProductCard } from "@/components/shop/ProductCard";
import { StateSelectModal } from "@/components/shop/StateSelectModal";

type StateMode = "all" | "mine" | "other";

interface ShopCatalogClientProps {
  products: Product[];
  initialCategory?: CategorySlug | "all";
  initialQuery?: string;
  initialSort?: CatalogSortOption;
}

export function ShopCatalogClient({
  products,
  initialCategory = "all",
  initialQuery = "",
  initialSort = "featured",
}: ShopCatalogClientProps) {
  const [selectedCategory, setSelectedCategory] = useState<CategorySlug | "all">(
    initialCategory,
  );
  const [query, setQuery] = useState(initialQuery);
  const [selectedSize, setSelectedSize] = useState("");
  const [selectedColor, setSelectedColor] = useState("");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sort, setSort] = useState<CatalogSortOption>(initialSort);
  const [filtersOpen, setFiltersOpen] = useState(false);

  // State filter: every state by default. "My state" uses the signed-in customer's saved state.
  const [stateMode, setStateMode] = useState<StateMode>("all");
  const [otherStateId, setOtherStateId] = useState("");
  const [stateModalOpen, setStateModalOpen] = useState(false);
  const accountStatus = useAccountStore((s) => s.status);
  const mySavedStateId = useAccountStore((s) => s.profile?.state ?? "");
  const openAuth = useAccountStore((s) => s.openAuth);
  const activeStateId =
    stateMode === "mine" ? mySavedStateId || undefined : stateMode === "other" ? otherStateId || undefined : undefined;

  function handleMyStateClick() {
    if (accountStatus !== "signed_in") {
      openAuth("login");
      return;
    }
    setStateMode("mine");
  }

  const activeCategoryMeta = CATEGORIES.find(
    (cat) => cat.slug === selectedCategory,
  );

  // Compute available size & color facets from the active category
  const categoryScopedProducts = useMemo(
    () =>
      selectedCategory === "all"
        ? products
        : products.filter((p) => p.category === selectedCategory),
    [products, selectedCategory],
  );

  const availableSizes = useMemo(
    () => getUniqueSizes(categoryScopedProducts.flatMap((p) => p.variants)),
    [categoryScopedProducts],
  );

  const availableColors = useMemo(
    () => getUniqueColors(categoryScopedProducts.flatMap((p) => p.variants)),
    [categoryScopedProducts],
  );

  const filteredProducts = useMemo(
    () =>
      filterAndSortProducts(products, {
        category: selectedCategory,
        query,
        size: selectedSize || undefined,
        color: selectedColor || undefined,
        inStockOnly,
        sort,
        stateId: activeStateId,
      }),
    [products, selectedCategory, query, selectedSize, selectedColor, inStockOnly, sort, activeStateId],
  );

  const hasActiveFilters =
    selectedCategory !== "all" ||
    query.trim() !== "" ||
    selectedSize !== "" ||
    selectedColor !== "" ||
    inStockOnly ||
    stateMode !== "all";

  function resetAllFilters() {
    setStateMode("all");
    setSelectedCategory("all");
    setQuery("");
    setSelectedSize("");
    setSelectedColor("");
    setInStockOnly(false);
    setSort("featured");
  }

  function handleCategorySelect(nextCategory: CategorySlug | "all") {
    setSelectedCategory(nextCategory);
    setSelectedSize("");
    setSelectedColor("");
  }

  return (
    <main className="bg-surface">
      {/* Editorial Warm-Stone Header Band (Matches Home Hero Palette) */}
      <section className="border-b border-[#ECE8E1] bg-[#F7F5F2] py-10 sm:py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-2 text-xs text-[#6E6A63]"
          >
            <Link href="/" className="transition hover:text-[#111111]">
              Home
            </Link>
            <span>/</span>
            <span className="font-medium text-[#111111]">
              {activeCategoryMeta ? activeCategoryMeta.name : "Shop"}
            </span>
          </nav>

          <div className="mt-4 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-[11px] font-semibold tracking-[0.22em] text-[#6E6A63] uppercase">
                OGOBEST COLLECTION
              </p>
              <h1 className="mt-2 font-sans text-3xl font-extrabold tracking-tight text-[#111111] uppercase sm:text-4xl">
                {activeCategoryMeta ? activeCategoryMeta.name : "ALL STYLES"}
              </h1>
              <p className="mt-2 max-w-xl text-xs leading-relaxed text-[#5D5952] sm:text-sm">
                {activeCategoryMeta
                  ? activeCategoryMeta.description
                  : "Browse curated women's wear, men's wear, shoes, bags, and accessories — available for pickup or delivery or delivery across Nigeria."}
              </p>
            </div>
            <p className="text-xs font-medium text-[#6E6A63]">
              Showing{" "}
              <span className="font-semibold text-[#111111]">
                {filteredProducts.length}
              </span>{" "}
              {filteredProducts.length === 1 ? "item" : "items"}
            </p>
          </div>
        </div>
      </section>

      {/* Controls & Catalog Grid */}
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-10">
        {/* Category Pills Row */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleCategorySelect("all")}
            className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
              selectedCategory === "all"
                ? "bg-[#111111] text-white"
                : "border border-[#DED9D0] bg-surface text-[#111111] hover:border-[#111111]"
            }`}
          >
            All ({products.length})
          </button>
          {CATEGORIES.map((category) => {
            const isActive = selectedCategory === category.slug;
            return (
              <button
                key={category.slug}
                type="button"
                onClick={() => handleCategorySelect(category.slug)}
                className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
                  isActive
                    ? "bg-[#111111] text-white"
                    : "border border-[#DED9D0] bg-surface text-[#111111] hover:border-[#111111]"
                }`}
              >
                {category.name}
              </button>
            );
          })}
        </div>

        {/* State filter: All states (default), My state, Other state */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setStateMode("all")}
            aria-pressed={stateMode === "all"}
            className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
              stateMode === "all"
                ? "bg-[#111111] text-white"
                : "border border-[#DED9D0] bg-surface text-[#111111] hover:border-[#111111]"
            }`}
          >
            All states
          </button>
          <button
            type="button"
            onClick={handleMyStateClick}
            aria-pressed={stateMode === "mine"}
            className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
              stateMode === "mine"
                ? "bg-[#111111] text-white"
                : "border border-[#DED9D0] bg-surface text-[#111111] hover:border-[#111111]"
            }`}
          >
            My state
          </button>
          <button
            type="button"
            onClick={() => {
              setStateMode("other");
              setStateModalOpen(true);
            }}
            aria-pressed={stateMode === "other"}
            className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
              stateMode === "other"
                ? "bg-[#111111] text-white"
                : "border border-[#DED9D0] bg-surface text-[#111111] hover:border-[#111111]"
            }`}
          >
            {stateMode === "other" && otherStateId ? `Other: ${stateName(otherStateId)}` : "Other state"}
          </button>
          <p className="text-[11px] text-[#6E6A63]">
            {stateMode === "all" && "Showing products from every state."}
            {stateMode === "mine" &&
              (accountStatus !== "signed_in"
                ? "Log in to see products from your state."
                : mySavedStateId
                  ? `Showing products sold from ${stateName(mySavedStateId)}.`
                  : "Add your state in your account to use this filter.")}
            {stateMode === "other" &&
              (otherStateId ? `Showing products sold from ${stateName(otherStateId)}.` : "Choose a state.")}
          </p>
        </div>

        {stateModalOpen && (
          <StateSelectModal
            selectedId={otherStateId}
            onSelect={(id) => {
              setOtherStateId(id);
              setStateModalOpen(false);
            }}
            onClose={() => {
              setStateModalOpen(false);
              if (!otherStateId) setStateMode("all");
            }}
          />
        )}

        {/* Search + Filter Toggle + Sort Bar */}
        <div className="mt-6 flex flex-col gap-3 border-b border-[#ECE8E1] pb-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#6E6A63]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search styles, colors, tags..."
              aria-label="Filter catalog by search"
              className="h-10 w-full rounded-[4px] border border-[#DED9D0] bg-[#F7F5F2] pr-3 pl-10 text-xs text-[#111111] placeholder:text-[#6E6A63] focus:border-[#111111] focus:bg-white focus:outline-none sm:text-sm"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setFiltersOpen((prev) => !prev)}
              className={`inline-flex h-10 items-center gap-2 rounded-[4px] border px-4 text-xs font-semibold transition ${
                filtersOpen || selectedSize || selectedColor || inStockOnly
                  ? "border-[#111111] bg-[#F7F5F2] text-[#111111]"
                  : "border-[#DED9D0] bg-surface text-[#111111] hover:border-[#111111]"
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Filters
            </button>

            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as CatalogSortOption)}
              aria-label="Sort products"
              className="h-10 rounded-[4px] border border-[#DED9D0] bg-surface px-3 text-xs font-semibold text-[#111111] focus:border-[#111111] focus:outline-none"
            >
              <option value="featured">Sort: Featured</option>
              <option value="newest">Sort: Newest</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="inline-flex h-10 items-center gap-1 rounded-[4px] px-3 text-xs font-medium text-[#6E6A63] transition hover:text-[#111111]"
              >
                <X className="h-3.5 w-3.5" />
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Expandable Size / Color / Availability Filter Drawer */}
        {filtersOpen && (
          <div className="mt-5 grid gap-6 rounded-xl border border-[#ECE8E1] bg-[#F7F5F2] p-5 sm:grid-cols-3">
            {/* Size Filter */}
            <div>
              <p className="text-[11px] font-semibold tracking-[0.16em] text-[#6E6A63] uppercase">
                Size
              </p>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {availableSizes.map((size) => {
                  const active = selectedSize === size;
                  return (
                    <button
                      key={size}
                      type="button"
                      onClick={() => setSelectedSize(active ? "" : size)}
                      className={`rounded-[4px] border px-3 py-1.5 text-xs font-semibold transition ${
                        active
                          ? "border-[#111111] bg-[#111111] text-white"
                          : "border-[#DED9D0] bg-white text-[#111111] hover:border-[#111111]"
                      }`}
                    >
                      {size}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Color Filter */}
            <div>
              <p className="text-[11px] font-semibold tracking-[0.16em] text-[#6E6A63] uppercase">
                Color
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {availableColors.map((c) => {
                  const active = selectedColor === c.color;
                  return (
                    <button
                      key={c.color}
                      type="button"
                      onClick={() => setSelectedColor(active ? "" : c.color)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${
                        active
                          ? "border-[#111111] bg-[#111111] text-white"
                          : "border-[#DED9D0] bg-white text-[#111111] hover:border-[#111111]"
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full border border-black/20"
                        style={{ backgroundColor: c.colorHex }}
                      />
                      {c.color}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Availability */}
            <div className="flex flex-col justify-between">
              <div>
                <p className="text-[11px] font-semibold tracking-[0.16em] text-[#6E6A63] uppercase">
                  Availability
                </p>
                <label className="mt-3 flex cursor-pointer items-center gap-2.5 text-xs font-medium text-[#111111]">
                  <input
                    type="checkbox"
                    checked={inStockOnly}
                    onChange={(e) => setInStockOnly(e.target.checked)}
                    className="h-4 w-4 rounded border-[#DED9D0] accent-[#111111]"
                  />
                  Show in-stock items only
                </label>
              </div>
            </div>
          </div>
        )}

        {/* Product Grid */}
        {filteredProducts.length === 0 ? (
          <div className="my-12 rounded-2xl border border-[#ECE8E1] bg-[#F7F5F2] px-6 py-16 text-center">
            <p className="font-sans text-lg font-bold text-[#111111]">
              No matching pieces found
            </p>
            <p className="mt-1.5 text-xs text-[#6E6A63] sm:text-sm">
              Try clearing your filters or switching to another category.
            </p>
            <button
              type="button"
              onClick={resetAllFilters}
              className="mt-6 inline-flex items-center rounded-[4px] bg-[#111111] px-6 py-2.5 text-xs font-semibold text-white transition hover:bg-[#2A2A2A]"
            >
              Reset All Filters
            </button>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-6 sm:gap-y-10 lg:grid-cols-4">
            {filteredProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                showQuickSelect
              />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
