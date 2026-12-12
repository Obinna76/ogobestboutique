import type { CategorySlug, Product, ProductVariant } from "@/types/store";
import { HEAD_OFFICE_STATE_ID } from "@/lib/constants/nigeria-states";

export type CatalogSortOption =
  | "featured"
  | "newest"
  | "price-asc"
  | "price-desc";

export interface CatalogFilterParams {
  category?: CategorySlug | "all";
  query?: string;
  size?: string;
  color?: string;
  inStockOnly?: boolean;
  sort?: CatalogSortOption;
  /** Only products from this state. Omit to show products from every state. */
  stateId?: string;
}

/**
 * The state a product is sold from. Boutique products (no seller) default to the
 * head office state. Returns undefined for seller products that have no state yet.
 */
export function productStateId(product: Product): string | undefined {
  if (product.state) return product.state;
  return product.sellerId ? undefined : HEAD_OFFICE_STATE_ID;
}

export function getProductTotalStock(product: Product): number {
  return product.variants.reduce((sum, variant) => sum + variant.stock, 0);
}

export function getUniqueColors(
  variants: ProductVariant[],
): Array<{ color: string; colorHex: string; imageIndex?: number }> {
  return Array.from(
    new Map(
      variants.map((variant) => [
        variant.color,
        {
          color: variant.color,
          colorHex: variant.colorHex,
          imageIndex: variant.imageIndex,
        },
      ]),
    ).values(),
  );
}

export function getUniqueSizes(variants: ProductVariant[]): string[] {
  return Array.from(new Set(variants.map((variant) => variant.size)));
}

export function findVariant(
  variants: ProductVariant[],
  size: string,
  color: string,
): ProductVariant | undefined {
  return variants.find(
    (variant) => variant.size === size && variant.color === color,
  );
}

export function filterAndSortProducts(
  products: Product[],
  filters: CatalogFilterParams,
): Product[] {
  const normalizedQuery = (filters.query ?? "").trim().toLowerCase();

  const filtered = products.filter((product) => {
    if (!product.isPublished) return false;

    if (filters.stateId && productStateId(product) !== filters.stateId) {
      return false;
    }

    if (
      filters.category &&
      filters.category !== "all" &&
      product.category !== filters.category
    ) {
      return false;
    }

    if (normalizedQuery) {
      const searchable = [
        product.name,
        product.description,
        product.category,
        ...product.tags,
      ]
        .join(" ")
        .toLowerCase();
      if (!searchable.includes(normalizedQuery)) {
        return false;
      }
    }

    if (filters.size) {
      const hasSize = product.variants.some(
        (v) => v.size === filters.size && (!filters.inStockOnly || v.stock > 0),
      );
      if (!hasSize) return false;
    }

    if (filters.color) {
      const hasColor = product.variants.some(
        (v) =>
          v.color === filters.color && (!filters.inStockOnly || v.stock > 0),
      );
      if (!hasColor) return false;
    }

    if (filters.inStockOnly && getProductTotalStock(product) <= 0) {
      return false;
    }

    return true;
  });

  const sorted = [...filtered];
  switch (filters.sort) {
    case "price-asc":
      sorted.sort((a, b) => a.priceKobo - b.priceKobo);
      break;
    case "price-desc":
      sorted.sort((a, b) => b.priceKobo - a.priceKobo);
      break;
    case "newest":
      sorted.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      break;
    case "featured":
    default:
      sorted.sort((a, b) => Number(b.featured) - Number(a.featured));
      break;
  }

  return sorted;
}
