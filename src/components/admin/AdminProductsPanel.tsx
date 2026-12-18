"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { BadgeCheck, Check, Eye, EyeOff, ImagePlus, Pencil, Plus, Search, X } from "lucide-react";
import { fetchAdminSellers } from "@/lib/sellers/client";
import { CATEGORIES } from "@/lib/constants/store";
import { getProductTotalStock } from "@/lib/utils/catalog";
import { MAX_PRODUCT_IMAGES, uploadProductImages, type UploadPurpose } from "@/lib/cloudinary/upload";
import { nextRandomStock } from "@/lib/products/random-stock";
import { detectClothColor } from "@/lib/products/detect-color";
import { formatNaira, nairaToKobo } from "@/lib/utils/currency";
import type {
  CategorySlug,
  Product,
  ProductImage,
  ProductVariant,
} from "@/types/store";

interface AdminProductsPanelProps {
  products: Product[];
  onUpdateVariantStock: (productId: string, sku: string, stock: number) => void | Promise<void>;
  onTogglePublished: (productId: string) => void | Promise<void>;
  onAddProduct: (product: Product) => void | Promise<void>;
  onUpdateProduct: (product: Product) => void | Promise<void>;
  /** Seller dashboard: hides store-only fields and limits publishing to approved products. */
  sellerMode?: boolean;
  /** Which upload rules the product photos follow. Defaults to the store's own uploads. */
  imagePurpose?: UploadPurpose;
  /** Admin only: approve or reject a seller's product. */
  onReviewProduct?: (productId: string, decision: "approved" | "rejected") => void | Promise<void>;
}

const REVIEW_LABEL: Record<NonNullable<Product["reviewStatus"]>, string> = {
  pending: "Awaiting review",
  approved: "Approved",
  rejected: "Rejected",
};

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

interface ColorOption {
  name: string;
  colorHex: string;
}

type FormState = { mode: "add" } | { mode: "edit"; product: Product } | null;

const SIZE_PRESETS = ["XS", "S", "M", "L", "XL", "XXL", "One Size"];

const COLOR_PRESETS: ColorOption[] = [
  { name: "Cream", colorHex: "#EFEAE1" },
  { name: "Oat", colorHex: "#DDD4C6" },
  { name: "Sand", colorHex: "#C7B8A1" },
  { name: "Camel", colorHex: "#C9A88E" },
  { name: "Tan", colorHex: "#D5B297" },
  { name: "Cognac", colorHex: "#8C583A" },
  { name: "Espresso", colorHex: "#4A3228" },
  { name: "Olive", colorHex: "#555B4A" },
  { name: "Navy", colorHex: "#1E2A44" },
  { name: "Grey", colorHex: "#8A8A8A" },
  { name: "Charcoal", colorHex: "#1F1F1F" },
  { name: "Black", colorHex: "#141414" },
  { name: "White", colorHex: "#FFFFFF" },
  { name: "Red", colorHex: "#D62828" },
  { name: "Burgundy", colorHex: "#6D1A2A" },
  { name: "Pink", colorHex: "#F4A6B8" },
  { name: "Hot Pink", colorHex: "#E0457B" },
  { name: "Orange", colorHex: "#F57C20" },
  { name: "Rust", colorHex: "#B7410E" },
  { name: "Yellow", colorHex: "#F7D31C" },
  { name: "Mustard", colorHex: "#D9A521" },
  { name: "Gold", colorHex: "#C9A227" },
  { name: "Brown", colorHex: "#6B4226" },
  { name: "Green", colorHex: "#2E8B57" },
  { name: "Mint", colorHex: "#A8E6CF" },
  { name: "Sky Blue", colorHex: "#87CEEB" },
  { name: "Blue", colorHex: "#2F6FDE" },
  { name: "Royal Blue", colorHex: "#1F3FBF" },
  { name: "Purple", colorHex: "#7B3FA0" },
  { name: "Lilac", colorHex: "#C8A2C8" },
  { name: "Silver", colorHex: "#C0C0C0" },
];

function sameText(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

function uniqueValues(values: string[]): string[] {
  const out: string[] = [];
  for (const value of values) {
    if (!out.some((o) => sameText(o, value))) out.push(value);
  }
  return out;
}

function comboKey(size: string, color: string): string {
  return `${size.trim().toLowerCase()}|${color.trim().toLowerCase()}`;
}

/** Preset colours plus any colour the product already uses. */
function buildColorOptions(existing: ProductVariant[]): ColorOption[] {
  const options = [...COLOR_PRESETS];
  for (const variant of existing) {
    if (!options.some((o) => sameText(o.name, variant.color))) {
      options.push({ name: variant.color, colorHex: variant.colorHex });
    }
  }
  return options;
}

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
    stock: "0",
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
  sellerMode = false,
  imagePurpose = "product",
  onReviewProduct,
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
  const [sizeOptions, setSizeOptions] = useState<string[]>(SIZE_PRESETS);
  const [colorOptions, setColorOptions] = useState<ColorOption[]>(COLOR_PRESETS);
  const [selectedSizes, setSelectedSizes] = useState<string[]>([]);
  const [selectedColors, setSelectedColors] = useState<string[]>([]);
  const [variantSearch, setVariantSearch] = useState("");
  const [customSize, setCustomSize] = useState("");
  const [customColor, setCustomColor] = useState({ name: "", colorHex: "#C9A88E" });
  const [keptImages, setKeptImages] = useState<ProductImage[]>([]);
  const [newFiles, setNewFiles] = useState<File[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  // Set when the colours were picked from a photo, not by the poster. Cleared when the poster taps a colour.
  const [autoPicked, setAutoPicked] = useState(false);
  // Latest picks, read by the async colour detection so it never overwrites a choice made meanwhile.
  const picksRef = useRef({ sizes: [] as string[], colors: [] as string[] });
  useEffect(() => {
    picksRef.current = { sizes: selectedSizes, colors: selectedColors };
  }, [selectedSizes, selectedColors]);
  const formRef = useRef<HTMLFormElement>(null);
  const [sellerNames, setSellerNames] = useState<Record<string, string>>({});

  // Business names for the seller tick on each product (admin view only).
  useEffect(() => {
    if (sellerMode) return;
    fetchAdminSellers()
      .then((list) => setSellerNames(Object.fromEntries(list.map((s) => [s.id, s.businessName]))))
      .catch(() => setSellerNames({}));
  }, [sellerMode]);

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
    setVariants([]);
    setSizeOptions(SIZE_PRESETS);
    setColorOptions(COLOR_PRESETS);
    setSelectedSizes([]);
    setSelectedColors([]);
    setVariantSearch("");
    setCustomSize("");
    setCustomColor({ name: "", colorHex: "#C9A88E" });
    setKeptImages([]);
    setNewFiles([]);
    setSaveError(null);
    setAutoPicked(false);
    setFormState({ mode: "add" });
  }

  function openEditForm(product: Product) {
    const sizes = uniqueValues(product.variants.map((v) => v.size));
    const colors = uniqueValues(product.variants.map((v) => v.color));
    setDraft(productToDraft(product));
    setVariants(product.variants.map(variantToDraft));
    setSizeOptions(uniqueValues([...SIZE_PRESETS, ...sizes]));
    setColorOptions(buildColorOptions(product.variants));
    setSelectedSizes(sizes);
    setSelectedColors(colors);
    setVariantSearch("");
    setCustomSize("");
    setCustomColor({ name: "", colorHex: "#C9A88E" });
    setKeptImages(product.images);
    setNewFiles([]);
    setSaveError(null);
    setAutoPicked(false);
    setFormState({ mode: "edit", product });
  }

  function closeForm() {
    setFormState(null);
    setSaveError(null);
  }

  /** Rebuild the size × colour rows from the picks, keeping stock already typed. */
  function syncVariants(
    sizes: string[],
    colors: string[],
    options: ColorOption[] = colorOptions,
  ) {
    // New rows get a random starting stock (3 to 10). It is drawn here, in the handler, not inside the state update.
    const drawn = new Map<string, number>();
    for (const size of sizes) {
      for (const color of colors) drawn.set(comboKey(size, color), nextRandomStock());
    }
    setVariants((prev) => {
      const next: VariantDraft[] = [];
      for (const size of sizes) {
        for (const color of colors) {
          const existing = prev.find(
            (v) => sameText(v.size, size) && sameText(v.color, color),
          );
          if (existing) {
            next.push(existing);
            continue;
          }
          const option = options.find((o) => sameText(o.name, color));
          next.push({
            ...blankVariantDraft(),
            size,
            color,
            colorHex: option?.colorHex ?? "#C9A88E",
            stock: String(drawn.get(comboKey(size, color)) ?? 0),
          });
        }
      }
      return next;
    });
  }

  function toggleSize(size: string) {
    const next = selectedSizes.some((s) => sameText(s, size))
      ? selectedSizes.filter((s) => !sameText(s, size))
      : [...selectedSizes, size];
    setSelectedSizes(next);
    syncVariants(next, selectedColors);
  }

  function toggleColor(color: string) {
    const next = selectedColors.some((c) => sameText(c, color))
      ? selectedColors.filter((c) => !sameText(c, color))
      : [...selectedColors, color];
    setSelectedColors(next);
    setAutoPicked(false);
    syncVariants(selectedSizes, next);
  }

  function addCustomSize() {
    const size = customSize.trim();
    if (!size) return;
    if (!sizeOptions.some((s) => sameText(s, size))) {
      setSizeOptions((prev) => [...prev, size]);
    }
    if (!selectedSizes.some((s) => sameText(s, size))) toggleSize(size);
    setCustomSize("");
  }

  function addCustomColor() {
    const name = customColor.name.trim();
    if (!name) return;
    const options = colorOptions.some((o) => sameText(o.name, name))
      ? colorOptions
      : [...colorOptions, { name, colorHex: customColor.colorHex }];
    setColorOptions(options);
    if (!selectedColors.some((c) => sameText(c, name))) {
      const next = [...selectedColors, name];
      setSelectedColors(next);
      syncVariants(selectedSizes, next, options);
    }
    setCustomColor((prev) => ({ ...prev, name: "" }));
  }

  /**
   * Picks colours from the cloth in newly added photos, only when the poster has chosen no colour.
   * Each colour gets the first photo it was read from.
   */
  async function autoPickColors(files: File[], firstIndex: number) {
    if (picksRef.current.colors.length > 0) return;
    const found: { name: string; imageIndex: number }[] = [];
    for (let i = 0; i < files.length; i += 1) {
      const option = await detectClothColor(files[i], colorOptions);
      if (!option) continue;
      if (!found.some((f) => sameText(f.name, option.name))) {
        found.push({ name: option.name, imageIndex: firstIndex + i });
      }
    }
    // The poster may have chosen colours while the photos were being read.
    if (found.length === 0 || picksRef.current.colors.length > 0) return;
    const colors = found.map((f) => f.name);
    setSelectedColors(colors);
    syncVariants(picksRef.current.sizes, colors);
    setVariants((prev) =>
      prev.map((v) => {
        const hit = found.find((f) => sameText(f.name, v.color));
        return hit ? { ...v, imageIndex: hit.imageIndex } : v;
      }),
    );
    setAutoPicked(true);
  }

  /** One photo per colour: applied to every size row of that colour. */
  function setColorPhoto(color: string, imageIndex: number | undefined) {
    setVariants((prev) =>
      prev.map((v) => (sameText(v.color, color) ? { ...v, imageIndex } : v)),
    );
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
    if (selectedColors.length === 0) {
      setSaveError(
        keptImages.length + newFiles.length === 0
          ? "Add a photo so we can pick the colour, or choose a colour yourself."
          : "We could not read a colour from your photo. Choose one yourself.",
      );
      return;
    }
    if (variants.length === 0) {
      setSaveError("Choose at least one size.");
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
      uploaded = await uploadProductImages(newFiles, name, imagePurpose);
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
        draft.description.trim() || "Curated piece from OgoBest Boutique, Nigeria.",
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

    try {
      if (original) {
        await onUpdateProduct(product);
      } else {
        await onAddProduct(product);
        setExpandedProductId(product.id);
      }
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Could not save the product.");
      setIsSaving(false);
      return;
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

            {!sellerMode && (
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
            )}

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

            {!sellerMode && (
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
            )}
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
                    const offset = keptImages.length + newFiles.length;
                    const accepted = picked.slice(0, Math.max(0, MAX_PRODUCT_IMAGES - offset));
                    setNewFiles((prev) =>
                      [...prev, ...accepted].slice(0, Math.max(0, MAX_PRODUCT_IMAGES - keptImages.length)),
                    );
                    e.target.value = "";
                    if (accepted.length > 0) void autoPickColors(accepted, offset);
                  }}
                />
              </label>
            </div>
            <p className="mt-2 text-[11px] text-[#6E6A63]">
              Removing an image takes it off this product. New images upload when you save.
            </p>
          </div>

          {/* Variants */}
          <div className="mt-6 space-y-4">
            <label className={labelClass}>Sizes, Colours &amp; Stock</label>

            {/* Colours */}
            <div className="rounded-xl border border-[#ECE8E1] bg-white p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] font-semibold tracking-wider text-[#6E6A63] uppercase">
                  Colours (tap to select)
                </p>
                <div className="relative w-44">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#6E6A63]" />
                  <input
                    type="search"
                    value={variantSearch}
                    onChange={(e) => setVariantSearch(e.target.value)}
                    placeholder="Search colour..."
                    className="h-8 w-full rounded-lg border border-[#DED9D0] bg-[#F7F5F2] pr-2.5 pl-8 text-xs text-[#111111]"
                  />
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {colorOptions
                  .filter((o) => {
                    const q = variantSearch.trim().toLowerCase();
                    return !q || o.name.toLowerCase().includes(q);
                  })
                  .map((option) => {
                    const on = selectedColors.some((c) => sameText(c, option.name));
                    return (
                      <button
                        key={option.name}
                        type="button"
                        onClick={() => toggleColor(option.name)}
                        aria-pressed={on}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                          on
                            ? "border-[#111111] bg-[#111111] text-white"
                            : "border-[#DED9D0] bg-white text-[#111111] hover:border-[#111111]"
                        }`}
                      >
                        <span
                          className="h-3 w-3 rounded-full border border-black/15"
                          style={{ backgroundColor: option.colorHex }}
                        />
                        {on && <Check className="h-3 w-3" />}
                        {option.name}
                      </button>
                    );
                  })}
                {colorOptions.every(
                  (o) => !o.name.toLowerCase().includes(variantSearch.trim().toLowerCase()),
                ) && (
                  <p className="text-xs text-[#6E6A63]">
                    No colour matches &quot;{variantSearch}&quot;. Add it below.
                  </p>
                )}
              </div>

              {autoPicked && selectedColors.length > 0 && (
                <p className="mt-3 text-[11px] font-semibold text-amber-700">
                  Colour picked from your photo. Tap a colour to change it.
                </p>
              )}

              <div className="mt-3 flex flex-wrap items-end gap-2 border-t border-[#ECE8E1] pt-3">
                <div className="min-w-[10rem] flex-1">
                  <label className="block text-[10px] font-semibold text-[#6E6A63]">New colour name</label>
                  <input
                    type="text"
                    value={customColor.name}
                    onChange={(e) => setCustomColor((prev) => ({ ...prev, name: e.target.value }))}
                    placeholder="e.g. Terracotta"
                    className="mt-1 h-9 w-full rounded-lg border border-[#DED9D0] bg-[#F7F5F2] px-2.5 text-xs text-[#111111]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-[#6E6A63]">Swatch</label>
                  <input
                    type="color"
                    value={customColor.colorHex}
                    onChange={(e) => setCustomColor((prev) => ({ ...prev, colorHex: e.target.value }))}
                    className="mt-1 h-9 w-12 rounded-lg border border-[#DED9D0] bg-white p-1"
                  />
                </div>
                <button
                  type="button"
                  onClick={addCustomColor}
                  className="inline-flex h-9 items-center gap-1 rounded-full border border-[#DED9D0] px-3.5 text-[11px] font-semibold text-[#111111] hover:border-[#111111]"
                >
                  <Plus className="h-3 w-3" />
                  Add colour
                </button>
              </div>
            </div>

            {/* Sizes */}
            <div className="rounded-xl border border-[#ECE8E1] bg-white p-3">
              <p className="text-[11px] font-semibold tracking-wider text-[#6E6A63] uppercase">
                Sizes (tap to select)
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {sizeOptions.map((size) => {
                  const on = selectedSizes.some((s) => sameText(s, size));
                  return (
                    <button
                      key={size}
                      type="button"
                      onClick={() => toggleSize(size)}
                      aria-pressed={on}
                      className={`inline-flex items-center gap-1 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                        on
                          ? "border-[#111111] bg-[#111111] text-white"
                          : "border-[#DED9D0] bg-white text-[#111111] hover:border-[#111111]"
                      }`}
                    >
                      {on && <Check className="h-3 w-3" />}
                      {size}
                    </button>
                  );
                })}
              </div>
              <div className="mt-3 flex items-end gap-2 border-t border-[#ECE8E1] pt-3">
                <div className="min-w-0 flex-1 sm:w-48 sm:flex-none">
                  <label className="block text-[10px] font-semibold text-[#6E6A63]">Other size</label>
                  <input
                    type="text"
                    value={customSize}
                    onChange={(e) => setCustomSize(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addCustomSize();
                      }
                    }}
                    placeholder="e.g. 42"
                    className="mt-1 h-9 w-full rounded-lg border border-[#DED9D0] bg-[#F7F5F2] px-2.5 text-xs text-[#111111]"
                  />
                </div>
                <button
                  type="button"
                  onClick={addCustomSize}
                  className="inline-flex h-9 items-center gap-1 rounded-full border border-[#DED9D0] px-3.5 text-[11px] font-semibold text-[#111111] hover:border-[#111111]"
                >
                  <Plus className="h-3 w-3" />
                  Add size
                </button>
              </div>
            </div>

            {/* Stock grid */}
            {selectedSizes.length > 0 && selectedColors.length > 0 ? (
              <div className="rounded-xl border border-[#ECE8E1] bg-white p-3">
                <p className="text-[11px] font-semibold tracking-wider text-[#6E6A63] uppercase">
                  Stock per size × colour
                </p>
                <div className="mt-3 overflow-x-auto">
                  <div
                    className="grid w-max gap-2"
                    style={{
                      gridTemplateColumns: `4rem repeat(${selectedColors.length}, minmax(6rem, 1fr))`,
                    }}
                  >
                    <div />
                    {selectedColors.map((color) => {
                      const option = colorOptions.find((o) => sameText(o.name, color));
                      return (
                        <div
                          key={color}
                          className="flex items-center gap-1.5 text-[11px] font-semibold text-[#111111]"
                        >
                          <span
                            className="h-3 w-3 rounded-full border border-black/15"
                            style={{ backgroundColor: option?.colorHex }}
                          />
                          {color}
                        </div>
                      );
                    })}

                    {selectedSizes.map((size) => (
                      <div key={size} className="contents">
                        <div className="flex items-center text-xs font-bold text-[#111111]">
                          {size}
                        </div>
                        {selectedColors.map((color) => {
                          const cell = variants.find(
                            (v) => sameText(v.size, size) && sameText(v.color, color),
                          );
                          if (!cell) return <div key={color} />;
                          return (
                            <input
                              key={color}
                              type="number"
                              min={0}
                              value={cell.stock}
                              aria-label={`Stock for ${size} ${color}`}
                              onChange={(e) => patchVariant(cell.key, { stock: e.target.value })}
                              className="h-9 w-full rounded-lg border border-[#DED9D0] bg-[#F7F5F2] px-2.5 text-xs text-[#111111]"
                            />
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Photo per colour */}
                <p className="mt-4 text-[11px] font-semibold tracking-wider text-[#6E6A63] uppercase">
                  Photo for each colour
                </p>
                <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {selectedColors.map((color) => {
                    const current = variants.find((v) => sameText(v.color, color))?.imageIndex;
                    return (
                      <label
                        key={color}
                        className="flex items-center justify-between gap-2 rounded-lg border border-[#ECE8E1] px-3 py-2 text-xs font-semibold text-[#111111]"
                      >
                        {color}
                        <select
                          value={current === undefined ? "" : String(current)}
                          onChange={(e) =>
                            setColorPhoto(
                              color,
                              e.target.value === "" ? undefined : Number(e.target.value),
                            )
                          }
                          className="h-8 rounded-lg border border-[#DED9D0] bg-[#F7F5F2] px-2 text-xs font-normal text-[#111111]"
                        >
                          <option value="">Auto (first photo)</option>
                          {keptImages.map((_, i) => (
                            <option key={`kept-${i}`} value={i}>
                              Photo {i + 1}
                            </option>
                          ))}
                          {newFiles.map((_, i) => (
                            <option key={`new-${i}`} value={keptImages.length + i}>
                              New photo {i + 1}
                            </option>
                          ))}
                        </select>
                      </label>
                    );
                  })}
                </div>
              </div>
            ) : (
              <p className="rounded-xl border border-dashed border-[#DED9D0] p-4 text-center text-xs text-[#6E6A63]">
                Pick at least one colour and one size to set stock.
              </p>
            )}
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
                    {!sellerMode && (
                      product.sellerId && sellerNames[product.sellerId] ? (
                        <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold text-amber-600">
                          <BadgeCheck className="h-3.5 w-3.5" />
                          {sellerNames[product.sellerId]}
                        </p>
                      ) : (
                        <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600">
                          <BadgeCheck className="h-3.5 w-3.5" />
                          OgoBest Admin
                        </p>
                      )
                    )}
                    <p className="text-xs text-[#6E6A63]">
                      {formatNaira(product.priceKobo)} · {product.category} ·{" "}
                      <span className="font-semibold text-[#111111]">
                        {totalStock} total units
                      </span>
                    </p>
                    {product.reviewStatus && (
                      <span
                        className={`mt-1 inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                          product.reviewStatus === "approved"
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : product.reviewStatus === "rejected"
                              ? "border-red-200 bg-red-50 text-red-700"
                              : "border-amber-200 bg-amber-50 text-amber-700"
                        }`}
                      >
                        {REVIEW_LABEL[product.reviewStatus]}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {(!sellerMode || product.reviewStatus === "approved") && (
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
                  )}

                  {onReviewProduct && product.reviewStatus === "pending" && (
                    <>
                      <button
                        type="button"
                        onClick={() => onReviewProduct(product.id, "approved")}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#111111] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#2A2A2A]"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => onReviewProduct(product.id, "rejected")}
                        className="inline-flex items-center gap-1.5 rounded-full border border-red-200 px-4 py-1.5 text-xs font-semibold text-red-700 hover:border-red-400"
                      >
                        <X className="h-3.5 w-3.5" />
                        Reject
                      </button>
                    </>
                  )}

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
