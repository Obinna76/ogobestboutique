import { getClientAuth } from "@/lib/firebase/client";
import type { PayoutBankAccount, Product, Seller, SellerDeliveryStatus, SellerStatus } from "@/types/store";
import type { SellerOrderView } from "@/lib/sellers/seller-orders";
import type { SellerApplicationInput, SellerProfileInput } from "@/lib/sellers/schema";

export interface PaystackBankOption {
  name: string;
  code: string;
}

/** Calls a seller or admin API route with the signed-in user's Firebase token. */
async function authedFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const user = getClientAuth().currentUser;
  if (!user) throw new Error("Please log in first.");
  const token = await user.getIdToken();
  const response = await fetch(path, {
    ...init,
    headers: {
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...(init.headers ?? {}),
      Authorization: `Bearer ${token}`,
    },
  });
  const data = (await response.json().catch(() => ({}))) as { error?: string } & T;
  if (!response.ok) throw new Error(data.error ?? `Request failed (${response.status}).`);
  return data;
}

export async function fetchMySeller(): Promise<Seller | null> {
  const data = await authedFetch<{ seller: Seller | null }>("/api/sellers");
  return data.seller;
}

export async function submitSellerApplication(input: SellerApplicationInput): Promise<Seller> {
  const data = await authedFetch<{ seller: Seller }>("/api/sellers", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return data.seller;
}

export async function fetchBankOptions(): Promise<PaystackBankOption[]> {
  const data = await authedFetch<{ banks: PaystackBankOption[] }>("/api/sellers/banks");
  return data.banks;
}

/** Saves a seller's or rider's payout account. The server checks the name with Paystack again. */
export async function savePayoutBank(bankCode: string, accountNumber: string): Promise<PayoutBankAccount> {
  const data = await authedFetch<{ bank: PayoutBankAccount }>("/api/partner/bank", {
    method: "PUT",
    body: JSON.stringify({ bankCode, accountNumber }),
  });
  return data.bank;
}

/** Paystack's name for a bank account. Shown to the user for checking; never saved from the browser. */
export async function resolvePayoutAccount(bankCode: string, accountNumber: string): Promise<string> {
  const data = await authedFetch<{ accountName: string }>("/api/banks/resolve", {
    method: "POST",
    body: JSON.stringify({ bankCode, accountNumber }),
  });
  return data.accountName;
}

/** The link name of the signed-in seller's live shop, or null while the shop is not approved. */
export async function fetchMyShopSlug(): Promise<string | null> {
  const data = await authedFetch<{ slug: string | null }>("/api/sellers/shop-link");
  return data.slug;
}

/** Replaces the shop-front photo shown on the landing page. */
export async function updateMyShopPhoto(shopFrontImage: { publicId: string; url: string; alt: string }): Promise<Seller> {
  const data = await authedFetch<{ seller: Seller }>("/api/sellers", {
    method: "PATCH",
    body: JSON.stringify({ shopFrontImage }),
  });
  return data.seller;
}

export async function updateMySeller(input: SellerProfileInput): Promise<Seller> {
  const data = await authedFetch<{ seller: Seller }>("/api/sellers", { method: "PATCH", body: JSON.stringify(input) });
  return data.seller;
}

export async function fetchAdminSellers(): Promise<Seller[]> {
  const data = await authedFetch<{ sellers: Seller[] }>("/api/admin/sellers");
  return data.sellers;
}

/** Admin changes where a seller is based. Their products follow the change. */
export async function setAdminSellerState(sellerId: string, state: string): Promise<Seller> {
  const data = await authedFetch<{ seller: Seller }>(`/api/admin/sellers/${encodeURIComponent(sellerId)}/state`, {
    method: "PATCH",
    body: JSON.stringify({ state }),
  });
  return data.seller;
}

export async function setAdminSellerStatus(sellerId: string, status: SellerStatus): Promise<Seller> {
  const data = await authedFetch<{ seller: Seller }>(`/api/admin/sellers/${encodeURIComponent(sellerId)}`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
  return data.seller;
}

/** Admin: permanently delete a seller and their products. Fails when the seller has orders. */
export async function deleteSellerAdmin(sellerId: string): Promise<void> {
  await authedFetch(`/api/admin/sellers/${encodeURIComponent(sellerId)}`, { method: "DELETE" });
}

export async function fetchSellerProducts(): Promise<Product[]> {
  const data = await authedFetch<{ products: Product[] }>("/api/seller/products");
  return data.products;
}

export async function createSellerProductRequest(product: Product): Promise<Product> {
  const data = await authedFetch<{ product: Product }>("/api/seller/products", {
    method: "POST",
    body: JSON.stringify(product),
  });
  return data.product;
}

export async function updateSellerProductRequest(product: Product): Promise<Product> {
  const data = await authedFetch<{ product: Product }>(
    `/api/seller/products/${encodeURIComponent(product.id)}`,
    { method: "PUT", body: JSON.stringify(product) },
  );
  return data.product;
}

export async function setSellerProductPublishedRequest(productId: string, isPublished: boolean): Promise<Product> {
  const data = await authedFetch<{ product: Product }>(
    `/api/seller/products/${encodeURIComponent(productId)}`,
    { method: "PATCH", body: JSON.stringify({ isPublished }) },
  );
  return data.product;
}

export async function setSellerVariantStockRequest(productId: string, sku: string, stock: number): Promise<Product> {
  const data = await authedFetch<{ product: Product }>(
    `/api/seller/products/${encodeURIComponent(productId)}`,
    { method: "PATCH", body: JSON.stringify({ variantStock: { sku, stock } }) },
  );
  return data.product;
}

export async function fetchSellerOrders(): Promise<SellerOrderView[]> {
  const data = await authedFetch<{ orders: SellerOrderView[] }>("/api/seller/orders");
  return data.orders;
}

export async function postSellerDelivery(
  orderId: string,
  status: SellerDeliveryStatus,
  note: string,
): Promise<SellerOrderView> {
  const data = await authedFetch<{ order: SellerOrderView }>(
    `/api/seller/orders/${encodeURIComponent(orderId)}`,
    { method: "POST", body: JSON.stringify({ status, note: note.trim() || undefined }) },
  );
  return data.order;
}

export async function setAdminRefundAction(
  orderId: string,
  refundId: string,
  action: "approve" | "reject" | "mark_refunded",
): Promise<void> {
  await authedFetch(
    `/api/admin/orders/${encodeURIComponent(orderId)}/refunds/${encodeURIComponent(refundId)}`,
    { method: "PATCH", body: JSON.stringify({ action }) },
  );
}
