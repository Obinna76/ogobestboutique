"use client";

import Image from "next/image";
import { useMemo, useState } from "react";
import { Eye, EyeOff, ImagePlus, Minus, Plus, Search, X } from "lucide-react";
import { CATEGORIES } from "@/lib/constants/store";
import { getProductTotalStock } from "@/lib/utils/catalog";
import { MAX_PRODUCT_IMAGES, uploadProductImages } from "@/lib/cloudinary/upload";
import { formatNaira, nairaToKobo } from "@/lib/utils/currency";
import type { CategorySlug, Product } from "@/types/store";

interface AdminProductsPanelProps {
  products: Product[];
  onUpdateVariantStock: (productId: string, sku: string, stock: number) => void;
  onTogglePublished: (productId: string) => void;
  onAddProduct: (product: Product) => void;
}

export function AdminProductsPanel({
  products,
  onUpdateVariantStock,
  onTogglePublished,
  onAddProduct,
}: AdminProductsPanelProps) {
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<CategorySlug | "all">(
    "all",
  );
  const [expandedProductId, setExpandedProductId] = useState<string>(
    products[0]?.id ?? "",
  );
  const [showAddForm, setShowAddForm] = useState(false);

  // Add Product Form State
  const [newName, setNewName] = useState("");
  const [newCategory, setNewCategory] = useState<CategorySlug>("womens-wear");
  const [newPriceNaira, setNewPriceNaira] = useState("35000");
  const [newSize, setNewSize] = useState("M");
  const [newColor, setNewColor] = useState("Cream");
  const [newColorHex, setNewColorHex] = useState("#EFEAE1");
  const [newStock, setNewStock] = useState("5");
  const [newDescription, setNewDescription] = useState("");
  const [newFiles, setNewFiles] = useState<File[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== "all" && p.category !== categoryFilter) {
        return false;
      }
      if (q && !p.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [products, categoryFilter, search]);

  async function handleCreateProduct(event: React.FormEvent) {
    event.preventDefault();
    if (!newName.trim() || isSaving) return;
    setSaveError(null);
    setIsSaving(true);
    let uploadedImages;
    try {
      uploadedImages = await uploadProductImages(newFiles, newName.trim());
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Image upload failed.");
      setIsSaving(false);
      return;
    }

    const id = `prod-${Date.now()}`;
    const slug = newName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
    const priceNum = Math.max(500, Number(newPriceNaira) || 25000);
    const stockNum = Math.max(0, Number(newStock) || 0);
    const now = new Date().toISOString();

    const created: Product = {
      id,
      slug: `${slug}-${id.slice(-4)}`,
      name: newName.trim(),
      description:
        newDescription.trim() ||
        "Curated piece from OgoBest Boutique, Enugu.",
      category: newCategory,
      priceKobo: nairaToKobo(priceNum),
      images:
        uploadedImages.length > 0
          ? uploadedImages
          : [
              {
                publicId: `placeholder-${id}`,
                url: "/images/placeholder-product.svg",
                alt: newName.trim(),
              },
            ],
      variants: [
        {
          sku: `OGB-${id.slice(-4)}-${newSize.toUpperCase()}`,
          size: newSize.trim() || "One Size",
          color: newColor.trim() || "Default",
          colorHex: newColorHex,
          stock: stockNum,
        },
      ],
      featured: true,
      isNewArrival: true,
      isPublished: true,
      tags: [newCategory],
      createdAt: now,
      updatedAt: now,
    };

    onAddProduct(created);
    setExpandedProductId(created.id);
    setNewName("");
    setNewDescription("");
    setNewFiles([]);
    setIsSaving(false);
    setShowAddForm(false);
  }

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#ECE8E1] bg-surface p-4 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setCategoryFilter("all")}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              categoryFilter === "all"
                ? "bg-[#111111] text-white"
                : "bg-[#F7F5F2] text-[#111111] hover:bg-[#ECE8E1]"
            }`}
          >
            All ({products.length})
          </button>
          {CATEGORIES.map((cat) => (
            <button
              key={cat.slug}
              type="button"
              onClick={() => setCategoryFilter(cat.slug)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                categoryFilter === cat.slug
                  ? "bg-[#111111] text-white"
                  : "bg-[#F7F5F2] text-[#111111] hover:bg-[#ECE8E1]"
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2.5">
          <div className="relative flex-1 sm:w-52">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#6E6A63]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search products..."
              className="h-9 w-full rounded-lg border border-[#DED9D0] bg-[#F7F5F2] pr-3 pl-9 text-xs text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-[#111111] px-4 text-xs font-semibold text-white transition hover:bg-[#2A2A2A]"
          >
            {showAddForm ? (
              <>
                <X className="h-3.5 w-3.5" />
                Close
              </>
            ) : (
              <>
                <Plus className="h-3.5 w-3.5" />
                Add Product
              </>
            )}
          </button>
        </div>
      </div>

      {/* Add New Product Form (Cloudinary placeholder ready for Phase 5) */}
      {showAddForm && (
        <form
          onSubmit={handleCreateProduct}
          className="rounded-2xl border border-[#ECE8E1] bg-surface p-6"
        >
          <h3 className="font-sans text-base font-bold text-[#111111]">
            Add New Boutique Product
          </h3>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#111111]">
                Product Name *
              </label>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Silk Pleated Midi Skirt"
                className="mt-1 h-10 w-full rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-3 text-xs text-[#111111]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#111111]">
                Category
              </label>
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as CategorySlug)}
                className="mt-1 h-10 w-full rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-3 text-xs font-semibold text-[#111111]"
              >
                {CATEGORIES.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#111111]">
                Price (₦ NGN)
              </label>
              <input
                type="number"
                min={500}
                value={newPriceNaira}
                onChange={(e) => setNewPriceNaira(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-3 text-xs text-[#111111]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#111111]">
                Initial Size
              </label>
              <input
                type="text"
                value={newSize}
                onChange={(e) => setNewSize(e.target.value)}
                placeholder="M / 42 / One Size"
                className="mt-1 h-10 w-full rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-3 text-xs text-[#111111]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#111111]">
                Initial Color &amp; Stock
              </label>
              <div className="mt-1 flex gap-2">
                <input
                  type="color"
                  value={newColorHex}
                  onChange={(e) => setNewColorHex(e.target.value)}
                  className="h-10 w-11 rounded-lg border border-[#DED9D0] bg-white p-1"
                />
                <input
                  type="text"
                  value={newColor}
                  onChange={(e) => setNewColor(e.target.value)}
                  placeholder="Color"
                  className="h-10 flex-1 rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-3 text-xs text-[#111111]"
                />
                <input
                  type="number"
                  min={0}
                  value={newStock}
                  onChange={(e) => setNewStock(e.target.value)}
                  className="h-10 w-16 rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-2 text-center text-xs text-[#111111]"
                />
              </div>
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs font-semibold text-[#111111]">
                Description
              </label>
              <input
                type="text"
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                placeholder="Fabric, fit, and styling details..."
                className="mt-1 h-10 w-full rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-3 text-xs text-[#111111]"
              />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-[#DED9D0] bg-[#F7F5F2] px-4 py-3 text-xs text-[#6E6A63]">
            <label className="inline-flex cursor-pointer items-center gap-2">
              <ImagePlus className="h-4 w-4 text-[#111111]" />
              <span>
                {newFiles.length > 0
                  ? `${newFiles.length} image(s) selected`
                  : `Add up to ${MAX_PRODUCT_IMAGES} images (JPG, PNG, WebP)`}
              </span>
              <input
                type="file"
                accept="image/*"
                multiple
                className="sr-only"
                onChange={(e) =>
                  setNewFiles(Array.from(e.target.files ?? []).slice(0, MAX_PRODUCT_IMAGES))
                }
              />
            </label>
            {saveError && <p role="alert" className="w-full text-red-700">{saveError}</p>}
            <button
              type="submit"
              disabled={isSaving}
              className="rounded-full bg-[#111111] px-5 py-2 text-xs font-semibold text-white hover:bg-[#2A2A2A] disabled:opacity-60"
            >
              {isSaving ? "Uploading…" : "Save Product"}
            </button>
          </div>
        </form>
      )}

      {/* Products & Inline Size x Color Stock Matrix */}
      <div className="space-y-4">
        {filteredProducts.map((product) => {
          const isExpanded = expandedProductId === product.id;
          const totalStock = getProductTotalStock(product);

          return (
            <div
              key={product.id}
              className="overflow-hidden rounded-2xl border border-[#ECE8E1] bg-surface"
            >
              <div className="flex flex-wrap items-center justify-between gap-4 p-4 sm:p-5">
                <div className="flex items-center gap-4">
                  <div className="relative h-14 w-12 shrink-0 overflow-hidden rounded-lg bg-[#EFEDE8]">
                    <Image
                      src={
                        product.images[0]?.url ||
                        "/images/placeholder-product.svg"
                      }
                      alt={product.name}
                      fill
                      sizes="48px"
                      className="object-cover"
                    />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[#111111]">
                      {product.name}
                    </p>
                    <p className="text-xs text-[#6E6A63]">
                      {formatNaira(product.priceKobo)} · {product.category} ·{" "}
                      <span className="font-semibold text-[#111111]">
                        {totalStock} total units
                      </span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onTogglePublished(product.id)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                      product.isPublished
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                        : "border-[#DED9D0] bg-[#F7F5F2] text-[#6E6A63]"
                    }`}
                  >
                    {product.isPublished ? (
                      <>
                        <Eye className="h-3.5 w-3.5" />
                        Published
                      </>
                    ) : (
                      <>
                        <EyeOff className="h-3.5 w-3.5" />
                        Hidden
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setExpandedProductId(isExpanded ? "" : product.id)
                    }
                    className="rounded-full border border-[#DED9D0] px-4 py-1.5 text-xs font-semibold text-[#111111] hover:border-[#111111]"
                  >
                    {isExpanded ? "Hide Variants" : "Manage Size × Color Stock"}
                  </button>
                </div>
              </div>

              {isExpanded && (
                <div className="border-t border-[#ECE8E1] bg-[#F7F5F2] p-4 sm:p-5">
                  <p className="text-[11px] font-semibold tracking-wider text-[#6E6A63] uppercase">
                    Size × Color Stock Matrix
                  </p>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {product.variants.map((variant) => (
                      <div
                        key={variant.sku}
                        className="flex items-center justify-between rounded-xl border border-[#ECE8E1] bg-white px-3.5 py-2.5"
                      >
                        <div>
                          <div className="flex items-center gap-2 text-xs font-bold text-[#111111]">
                            <span
                              className="h-3 w-3 rounded-full border border-black/15"
                              style={{ backgroundColor: variant.colorHex }}
                            />
                            <span>
                              {variant.color} · Size {variant.size}
                            </span>
                          </div>
                          <p className="mt-0.5 font-mono text-[10px] text-[#6E6A63]">
                            {variant.sku}
                          </p>
                        </div>

                        <div className="inline-flex items-center gap-1 rounded-lg border border-[#DED9D0] p-0.5">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateVariantStock(
                                product.id,
                                variant.sku,
                                variant.stock - 1,
                              )
                            }
                            className="flex h-6 w-6 items-center justify-center rounded text-[#111111] hover:bg-[#F7F5F2]"
                            aria-label={`Decrease stock for ${variant.sku}`}
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="w-7 text-center text-xs font-bold text-[#111111]">
                            {variant.stock}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateVariantStock(
                                product.id,
                                variant.sku,
                                variant.stock + 1,
                              )
                            }
                            className="flex h-6 w-6 items-center justify-center rounded text-[#111111] hover:bg-[#F7F5F2]"
                            aria-label={`Increase stock for ${variant.sku}`}
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
