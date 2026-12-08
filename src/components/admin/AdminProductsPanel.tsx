"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Eye, EyeOff, ImagePlus, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { CATEGORIES } from "@/lib/constants/store";
import { getProductTotalStock } from "@/lib/utils/catalog";
import { MAX_PRODUCT_IMAGES, uploadProductImages } from "@/lib/cloudinary/upload";
import { formatNaira, nairaToKobo } from "@/lib/utils/currency";
import type {
  CategorySlug,
  Product,
  ProductImage,
  ProductVariant,
} from "@/types/store";

interface AdminProductsPanelProps {
  products: Product[];
  onUpdateVariantStock: (productId: string, sku: string, stock: number) => void;
  onTogglePublished: (productId: string) => void;
  onAddProduct: (product: Product) => void;
  onUpdateProduct: (product: Product) => void;
}

interface ProductDraft {
  name: string;
  category: CategorySlug;
  priceNaira: string;
  compareAtNaira: string;
  description: string;
  tags: string;
  featured: boolean;
  isNewArrival: boolean;
  isPublished: boolean;
  likeBoost: string;
}

interface VariantDraft {
  key: string;
  /** Existing SKU. New variants have no SKU until the product is saved. */
  sku: string;
  isNew: boolean;
  size: string;
  color: string;
  colorHex: string;
  stock: string;
  priceOverrideNaira: string;
  imageIndex?: number;
}

type FormState = { mode: "add" } | { mode: "edit"; product: Product } | null;

const EMPTY_DRAFT: ProductDraft = {
  name: "",
  category: "womens-wear",
  priceNaira: "35000",
  compareAtNaira: "",
  description: "",
  tags: "",
  featured: true,
  isNewArrival: true,
  isPublished: true,
  likeBoost: "0",
};

const inputClass =
  "mt-1 h-10 w-full rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-3 text-xs text-[#111111]";
const labelClass = "block text-xs font-semibold text-[#111111]";

function randomKey() {
  return Math.random().toString(36).slice(2, 10);
}

function makeSku(productSuffix: string, size: string) {
  const sizePart = size.toUpperCase().replace(/[^A-Z0-9]+/g, "") || "STD";
  const token = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `OGB-${productSuffix}-${sizePart}-${token}`;
}

function blankVariantDraft(): VariantDraft {
  return {
    key: randomKey(),
    sku: "",
    isNew: true,
    size: "M",
    color: "Cream",
    colorHex: "#EFEAE1",
    stock: "5",
    priceOverrideNaira: "",
  };
}

function variantToDraft(variant: ProductVariant): VariantDraft {
  return {
    key: randomKey(),
    sku: variant.sku,
    isNew: false,
    size: variant.size,
    color: variant.color,
    colorHex: variant.colorHex,
    stock: String(variant.stock),
    priceOverrideNaira:
      variant.priceOverrideKobo !== undefined
        ? String(variant.priceOverrideKobo / 100)
        : "",
    imageIndex: variant.imageIndex,
  };
}

function productToDraft(product: Product): ProductDraft {
  return {
    name: product.name,
    category: product.category,
    priceNaira: String(product.priceKobo / 100),
    compareAtNaira:
      product.compareAtPriceKobo !== undefined
        ? String(product.compareAtPriceKobo / 100)
        : "",
    description: product.description,
    tags: product.tags.join(", "),
    featured: product.featured,
    isNewArrival: product.isNewArrival,
    isPublished: product.isPublished,
    likeBoost: String(product.likeBoost ?? 0),
  };
}

export function AdminProductsPanel({
  products,
  onUpdateVariantStock,
  onTogglePublished,
  onAddProduct,
  onUpdateProduct,
}: AdminProductsPanelProps) {
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<CategorySlug | "all">(
    "all",
  );
  const [expandedProductId, setExpandedProductId] = useState<string>(
    products[0]?.id ?? "",
  );

  const [formState, setFormState] = useState<FormState>(null);
  const [draft, setDraft] = useState<ProductDraft>(EMPTY_DRAFT);
  const [variants, setVariants] = useState<VariantDraft[]>([]);
  const [keptImages, setKeptImages] = useState<ProductImage[]>([]);
  const [newFiles, setNewFiles] = useState<File[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const isFormOpen = formState !== null;
  const isEditing = formState?.mode === "edit";

  useEffect(() => {
    if (formState?.mode === "edit") {
      formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [formState]);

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

  function patchDraft(patch: Partial<ProductDraft>) {
    setDraft((prev) => ({ ...prev, ...patch }));
  }

  function patchVariant(key: string, patch: Partial<VariantDraft>) {
    setVariants((prev) =>
      prev.map((v) => (v.key === key ? { ...v, ...patch } : v)),
    );
  }

  function openAddForm() {
    setDraft(EMPTY_DRAFT);
    setVariants([blankVariantDraft()]);
    setKeptImages([]);
    setNewFiles([]);
    setSaveError(null);
    setFormState({ mode: "add" });
  }

  function openEditForm(product: Product) {
    setDraft(productToDraft(product));
    setVariants(product.variants.map(variantToDraft));
    setKeptImages(product.images);
    setNewFiles([]);
    setSaveError(null);
    setFormState({ mode: "edit", product });
  }

  function closeForm() {
    setFormState(null);
    setSaveError(null);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!formState || isSaving) return;

    const name = draft.name.trim();
    if (!name) {
      setSaveError("Product name is required.");
      return;
    }
    const priceNum = Number(draft.priceNaira);
    if (!Number.isFinite(priceNum) || priceNum < 500) {
      setSaveError("Price must be at least ₦500.");
      return;
    }
    const compareNum = draft.compareAtNaira.trim()
      ? Number(draft.compareAtNaira)
      : undefined;
    if (
      compareNum !== undefined &&
      (!Number.isFinite(compareNum) || compareNum <= priceNum)
    ) {
      setSaveError("Compare-at price must be higher than the price.");
      return;
    }
    if (variants.length === 0) {
      setSaveError("Add at least one size and colour variant.");
      return;
    }
    if (keptImages.length + newFiles.length > MAX_PRODUCT_IMAGES) {
      setSaveError(`A product can have up to ${MAX_PRODUCT_IMAGES} images.`);
      return;
    }

    const productId =
      formState.mode === "edit" ? formState.product.id : `prod-${Date.now()}`;
    const suffix = productId.slice(-4);

    const seenCombos = new Set<string>();
    const cleanVariants: ProductVariant[] = [];
    for (const v of variants) {
      const size = v.size.trim() || "One Size";
      const color = v.color.trim() || "Default";
      const combo = `${size.toLowerCase()}|${color.toLowerCase()}`;
      if (seenCombos.has(combo)) {
        setSaveError(`Size "${size}" in colour "${color}" is listed twice.`);
        return;
      }
      seenCombos.add(combo);

      const variant: ProductVariant = {
        sku: v.isNew ? makeSku(suffix, size) : v.sku,
        size,
        color,
        colorHex: v.colorHex,
        stock: Math.max(0, Math.floor(Number(v.stock) || 0)),
      };
      if (v.imageIndex !== undefined) variant.imageIndex = v.imageIndex;
      if (v.priceOverrideNaira.trim()) {
        const override = Number(v.priceOverrideNaira);
        if (!Number.isFinite(override) || override < 500) {
          setSaveError(`Price override for ${size} / ${color} must be at least ₦500.`);
          return;
        }
        variant.priceOverrideKobo = nairaToKobo(override);
      }
      cleanVariants.push(variant);
    }

    setSaveError(null);
    setIsSaving(true);
    let uploaded: ProductImage[] = [];
    try {
      uploaded = await uploadProductImages(newFiles, name);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Image upload failed.");
      setIsSaving(false);
      return;
    }

    const images = [...keptImages, ...uploaded];
    const tags = draft.tags
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
    const now = new Date().toISOString();
    const original = formState.mode === "edit" ? formState.product : null;

    const product: Product = {
      id: productId,
      slug: original
        ? original.slug
        : `${name
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/(^-|-$)/g, "")}-${suffix}`,
      name,
      description:
        draft.description.trim() || "Curated piece from OgoBest Boutique, Enugu.",
      category: draft.category,
      priceKobo: nairaToKobo(priceNum),
      images:
        images.length > 0
          ? images
          : [
              {
                publicId: `placeholder-${productId}`,
                url: "/images/placeholder-product.svg",
                alt: name,
              },
            ],
      variants: cleanVariants,
      featured: draft.featured,
      isNewArrival: draft.isNewArrival,
      isPublished: draft.isPublished,
      likeBoost: Math.max(0, Math.floor(Number(draft.likeBoost) || 0)),
      tags: tags.length > 0 ? tags : [draft.category],
      createdAt: original ? original.createdAt : now,
      updatedAt: now,
      ...(compareNum !== undefined
        ? { compareAtPriceKobo: nairaToKobo(compareNum) }
        : {}),
    };

    if (original) {
      onUpdateProduct(product);
    } else {
      onAddProduct(product);
      setExpandedProductId(product.id);
    }
    setIsSaving(false);
    closeForm();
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
            onClick={() => (isFormOpen ? closeForm() : openAddForm())}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-[#111111] px-4 text-xs font-semibold text-white transition hover:bg-[#2A2A2A]"
          >
            {isFormOpen ? (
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

      {/* Add / Edit product form */}
      {formState && (
        <form
          ref={formRef}
          onSubmit={handleSubmit}
          className="rounded-2xl border border-[#ECE8E1] bg-surface p-6"
        >
          <h3 className="font-sans text-base font-bold text-[#111111]">
            {isEditing
              ? `Edit Product: ${formState.product.name}`
              : "Add New Boutique Product"}
          </h3>

          {/* Basic details */}
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className={labelClass}>Product Name *</label>
              <input
                type="text"
                required
                value={draft.name}
                onChange={(e) => patchDraft({ name: e.target.value })}
                placeholder="e.g. Silk Pleated Midi Skirt"
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass}>Category</label>
              <select
                value={draft.category}
                onChange={(e) =>
                  patchDraft({ category: e.target.value as CategorySlug })
                }
                className={`${inputClass} font-semibold`}
              >
                {CATEGORIES.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={labelClass}>Price (₦ NGN)</label>
              <input
                type="number"
                min={500}
                value={draft.priceNaira}
                onChange={(e) => patchDraft({ priceNaira: e.target.value })}
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass}>Starting Likes</label>
              <input
                type="number"
                min={0}
                value={draft.likeBoost}
                onChange={(e) => patchDraft({ likeBoost: e.target.value })}
                placeholder="0"
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass}>Compare-at Price (optional)</label>
              <input
                type="number"
                min={0}
                value={draft.compareAtNaira}
                onChange={(e) => patchDraft({ compareAtNaira: e.target.value })}
                placeholder="Shows as crossed-out price"
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass}>Tags (comma separated)</label>
              <input
                type="text"
                value={draft.tags}
                onChange={(e) => patchDraft({ tags: e.target.value })}
                placeholder="silk, midi, office"
                className={inputClass}
              />
            </div>

            <div className="sm:col-span-3">
              <label className={labelClass}>Description</label>
              <textarea
                rows={3}
                value={draft.description}
                onChange={(e) => patchDraft({ description: e.target.value })}
                placeholder="Fabric, fit, and styling details..."
                className="mt-1 w-full rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-3 py-2 text-xs text-[#111111]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-5 sm:col-span-3">
              {(
                [
                  ["isPublished", "Published"],
                  ["featured", "Featured"],
                  ["isNewArrival", "New arrival"],
                ] as const
              ).map(([key, label]) => (
                <label
                  key={key}
                  className="inline-flex items-center gap-2 text-xs font-semibold text-[#111111]"
                >
                  <input
                    type="checkbox"
                    checked={draft[key]}
                    onChange={(e) => patchDraft({ [key]: e.target.checked })}
                    className="h-4 w-4 accent-[#111111]"
                  />
                  {label}
                </label>
              ))}
            </div>
          </div>

          {/* Images */}
          <div className="mt-6">
            <label className={labelClass}>
              Product Images ({keptImages.length + newFiles.length}/{MAX_PRODUCT_IMAGES})
            </label>
            <div className="mt-2 flex flex-wrap gap-2">
              {keptImages.map((image, index) => (
                <div
                  key={image.publicId}
                  className="relative h-20 w-16 overflow-hidden rounded-lg border border-[#ECE8E1] bg-[#EFEDE8]"
                >
                  <Image
                    src={image.url}
                    alt={image.alt}
                    fill
                    sizes="64px"
                    className="object-cover"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setKeptImages((prev) => prev.filter((_, i) => i !== index))
                    }
                    aria-label="Remove image"
                    className="absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-white/90 text-[#111111] shadow"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}

              {newFiles.map((file, index) => (
                <div
                  key={`${file.name}-${index}`}
                  className="relative flex h-20 w-16 flex-col items-center justify-center overflow-hidden rounded-lg border border-dashed border-[#111111] bg-white p-1"
                >
                  <span className="line-clamp-2 text-center text-[9px] text-[#6E6A63]">
                    {file.name}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setNewFiles((prev) => prev.filter((_, i) => i !== index))
                    }
                    aria-label="Remove selected image"
                    className="absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-white/90 text-[#111111] shadow"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}

              <label className="flex h-20 w-16 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-[#DED9D0] bg-[#F7F5F2] text-[10px] text-[#6E6A63] hover:border-[#111111]">
                <ImagePlus className="h-4 w-4 text-[#111111]" />
                Add
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="sr-only"
                  onChange={(e) => {
                    const picked = Array.from(e.target.files ?? []);
                    const room = MAX_PRODUCT_IMAGES - keptImages.length;
                    setNewFiles((prev) => [...prev, ...picked].slice(0, Math.max(0, room)));
                    e.target.value = "";
                  }}
                />
              </label>
            </div>
            <p className="mt-2 text-[11px] text-[#6E6A63]">
              Removing an image takes it off this product. New images upload when you save.
            </p>
          </div>

          {/* Variants */}
          <div className="mt-6">
            <div className="flex items-center justify-between">
              <label className={labelClass}>Sizes, Colours &amp; Stock</label>
              <button
                type="button"
                onClick={() => setVariants((prev) => [...prev, blankVariantDraft()])}
                className="inline-flex items-center gap-1 rounded-full border border-[#DED9D0] px-3 py-1 text-[11px] font-semibold text-[#111111] hover:border-[#111111]"
              >
                <Plus className="h-3 w-3" />
                Add variant
              </button>
            </div>

            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {variants.map((v) => (
                <div
                  key={v.key}
                  className="space-y-2 rounded-xl border border-[#ECE8E1] bg-white p-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] text-[#6E6A63]">
                      {v.isNew ? "New variant (SKU on save)" : v.sku}
                    </span>
                    <button
                      type="button"
                      disabled={variants.length === 1}
                      onClick={() =>
                        setVariants((prev) => prev.filter((x) => x.key !== v.key))
                      }
                      aria-label="Remove variant"
                      className="flex h-6 w-6 items-center justify-center rounded text-[#6E6A63] hover:bg-[#F7F5F2] hover:text-red-700 disabled:opacity-30"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-semibold text-[#6E6A63]">Size</label>
                      <input
                        type="text"
                        value={v.size}
                        onChange={(e) => patchVariant(v.key, { size: e.target.value })}
                        className="mt-1 h-9 w-full rounded-lg border border-[#DED9D0] bg-[#F7F5F2] px-2.5 text-xs text-[#111111]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-[#6E6A63]">Stock</label>
                      <input
                        type="number"
                        min={0}
                        value={v.stock}
                        onChange={(e) => patchVariant(v.key, { stock: e.target.value })}
                        className="mt-1 h-9 w-full rounded-lg border border-[#DED9D0] bg-[#F7F5F2] px-2.5 text-xs text-[#111111]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-[#6E6A63]">Colour name</label>
                      <input
                        type="text"
                        value={v.color}
                        onChange={(e) => patchVariant(v.key, { color: e.target.value })}
                        className="mt-1 h-9 w-full rounded-lg border border-[#DED9D0] bg-[#F7F5F2] px-2.5 text-xs text-[#111111]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-[#6E6A63]">Swatch</label>
                      <input
                        type="color"
                        value={v.colorHex}
                        onChange={(e) => patchVariant(v.key, { colorHex: e.target.value })}
                        className="mt-1 h-9 w-full rounded-lg border border-[#DED9D0] bg-white p-1"
                      />
                    </div>
                    <div className="col-span-2">
                      <label className="block text-[10px] font-semibold text-[#6E6A63]">
                        Price override (₦, optional)
                      </label>
                      <input
                        type="number"
                        min={500}
                        value={v.priceOverrideNaira}
                        onChange={(e) =>
                          patchVariant(v.key, { priceOverrideNaira: e.target.value })
                        }
                        placeholder={`Product price: ${draft.priceNaira || "0"}`}
                        className="mt-1 h-9 w-full rounded-lg border border-[#DED9D0] bg-[#F7F5F2] px-2.5 text-xs text-[#111111]"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Footer */}
          <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
            {saveError && (
              <p role="alert" className="mr-auto text-xs text-red-700">
                {saveError}
              </p>
            )}
            <button
              type="button"
              onClick={closeForm}
              className="rounded-full border border-[#DED9D0] px-5 py-2 text-xs font-semibold text-[#111111] hover:border-[#111111]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="rounded-full bg-[#111111] px-5 py-2 text-xs font-semibold text-white hover:bg-[#2A2A2A] disabled:opacity-60"
            >
              {isSaving
                ? "Saving…"
                : isEditing
                  ? "Save Changes"
                  : "Save Product"}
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

                <div className="flex flex-wrap items-center gap-2">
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
                    onClick={() => openEditForm(product)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#DED9D0] px-4 py-1.5 text-xs font-semibold text-[#111111] hover:border-[#111111]"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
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
                            <span className="text-xs font-bold">−</span>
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
