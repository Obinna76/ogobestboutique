import "server-only";
import { z } from "zod";
import { getAdminDb } from "@/lib/firebase/admin";
import type { Product } from "@/types/store";
import { getSellerById } from "@/lib/sellers/sellers";

const PRODUCTS = "products";
const SELLER_IMAGE_MARKER = "/ogobest/sellers/";

export class SellerProductError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

const imageSchema = z.object({
  publicId: z.string().min(1).max(200),
  url: z
    .string()
    .url()
    .refine((url) => url.includes(SELLER_IMAGE_MARKER), "Upload product photos from the form."),
  alt: z.string().max(200),
  width: z.number().int().optional(),
  height: z.number().int().optional(),
});

const variantSchema = z.object({
  sku: z.string().min(1).max(80),
  size: z.string().min(1).max(40),
  color: z.string().min(1).max(40),
  colorHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Choose a valid colour."),
  stock: z.number().int().min(0).max(100000),
  imageIndex: z.number().int().min(0).max(5).optional(),
  priceOverrideKobo: z.number().int().min(50000).optional(),
});

/** Product fields a seller may set. Featured, likes and publishing are never set by sellers. */
export const sellerProductSchema = z.object({
  id: z.string().min(1).max(120),
  slug: z.string().min(1).max(160),
  name: z.string().trim().min(2, "Enter a product name.").max(120),
  description: z.string().trim().max(3000),
  category: z.enum(["womens-wear", "mens-wear", "shoes", "bags", "accessories"]),
  priceKobo: z.number().int().min(50000, "Price must be at least ₦500."),
  compareAtPriceKobo: z.number().int().min(0).optional(),
  images: z.array(imageSchema).min(1, "Upload at least one product photo.").max(6),
  variants: z.array(variantSchema).min(1, "Add at least one size and colour.").max(200),
  tags: z.array(z.string().max(40)).max(20),
});

export type SellerProductInput = z.infer<typeof sellerProductSchema>;

function requireDb() {
  const db = getAdminDb();
  if (!db) throw new SellerProductError("Firebase is not configured.", 503);
  return db;
}

function checkUniqueSkus(variants: SellerProductInput["variants"]) {
  const skus = new Set<string>();
  for (const v of variants) {
    if (skus.has(v.sku)) throw new SellerProductError("Two variants share the same SKU.", 400);
    skus.add(v.sku);
  }
}

function parseInput(input: unknown): SellerProductInput {
  const parsed = sellerProductSchema.safeParse(input);
  if (!parsed.success) {
    throw new SellerProductError(parsed.error.issues[0]?.message ?? "Check the product and try again.", 400);
  }
  checkUniqueSkus(parsed.data.variants);
  return parsed.data;
}

/** Products a seller has posted, newest first. */
export async function listSellerProducts(sellerId: string): Promise<Product[]> {
  const snapshot = await requireDb().collection(PRODUCTS).where("sellerId", "==", sellerId).get();
  return snapshot.docs
    .map((doc) => ({ ...(doc.data() as Omit<Product, "id">), id: doc.id }) as Product)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** New seller products start hidden and waiting for admin review. */
export async function createSellerProduct(sellerId: string, input: unknown): Promise<Product> {
  const data = parseInput(input);
  if (!data.id.startsWith("prod-")) throw new SellerProductError("Invalid product ID.", 400);
  const seller = await getSellerById(sellerId);
  const now = new Date().toISOString();
  const product: Product = {
    ...data,
    sellerId,
    // Products are sold from the seller's state, so the shop filter can use it.
    ...(seller?.state ? { state: seller.state } : {}),
    featured: false,
    isNewArrival: true,
    isPublished: false,
    reviewStatus: "pending",
    likeBoost: 0,
    createdAt: now,
    updatedAt: now,
  };
  try {
    await requireDb().collection(PRODUCTS).doc(data.id).create(product);
  } catch {
    throw new SellerProductError("This product already exists.", 409);
  }
  return product;
}

/** Editing sends the product back to review, so it is hidden until an admin approves it again. */
export async function updateSellerProduct(sellerId: string, productId: string, input: unknown): Promise<Product> {
  const data = parseInput(input);
  if (data.id !== productId) throw new SellerProductError("Product ID does not match.", 400);

  const ref = requireDb().collection(PRODUCTS).doc(productId);
  const snapshot = await ref.get();
  const existing = snapshot.exists ? ({ ...(snapshot.data() as Omit<Product, "id">), id: productId } as Product) : null;
  if (!existing || existing.sellerId !== sellerId) throw new SellerProductError("Product not found.", 404);

  const { compareAtPriceKobo: _ignored, ...rest } = existing;
  void _ignored;
  const product: Product = {
    ...rest,
    ...data,
    compareAtPriceKobo: data.compareAtPriceKobo,
    isPublished: false,
    reviewStatus: "pending",
    updatedAt: new Date().toISOString(),
  };
  if (product.compareAtPriceKobo === undefined) delete product.compareAtPriceKobo;
  await ref.set(product);
  return product;
}

/** Sellers can hide their approved products, but cannot publish unapproved ones. */
export async function setSellerProductPublished(
  sellerId: string,
  productId: string,
  isPublished: boolean,
): Promise<Product> {
  const ref = requireDb().collection(PRODUCTS).doc(productId);
  const snapshot = await ref.get();
  const existing = snapshot.exists ? ({ ...(snapshot.data() as Omit<Product, "id">), id: productId } as Product) : null;
  if (!existing || existing.sellerId !== sellerId) throw new SellerProductError("Product not found.", 404);
  if (isPublished && existing.reviewStatus !== "approved") {
    throw new SellerProductError("This product must be approved by the store before it can be shown.", 409);
  }
  const updated = { ...existing, isPublished, updatedAt: new Date().toISOString() };
  await ref.update({ isPublished, updatedAt: updated.updatedAt });
  return updated;
}

/** Stock changes do not need a new review. */
export async function setSellerVariantStock(
  sellerId: string,
  productId: string,
  sku: string,
  stock: number,
): Promise<Product> {
  if (!Number.isInteger(stock) || stock < 0 || stock > 100000) {
    throw new SellerProductError("Stock must be a whole number from 0 up.", 400);
  }
  const ref = requireDb().collection(PRODUCTS).doc(productId);
  return requireDb().runTransaction(async (tx) => {
    const snapshot = await tx.get(ref);
    const existing = snapshot.exists ? ({ ...(snapshot.data() as Omit<Product, "id">), id: productId } as Product) : null;
    if (!existing || existing.sellerId !== sellerId) throw new SellerProductError("Product not found.", 404);
    if (!existing.variants.some((v) => v.sku === sku)) throw new SellerProductError("Variant not found.", 404);

    const variants = existing.variants.map((v) => (v.sku === sku ? { ...v, stock } : v));
    const updatedAt = new Date().toISOString();
    tx.update(ref, { variants, updatedAt });
    return { ...existing, variants, updatedAt };
  });
}
