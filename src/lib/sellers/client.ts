import { getClientAuth } from "@/lib/firebase/client";
import type { Seller, SellerStatus } from "@/types/store";
import type { SellerApplicationInput } from "@/lib/sellers/schema";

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

export async function fetchAdminSellers(): Promise<Seller[]> {
  const data = await authedFetch<{ sellers: Seller[] }>("/api/admin/sellers");
  return data.sellers;
}

export async function setAdminSellerStatus(sellerId: string, status: SellerStatus): Promise<Seller> {
  const data = await authedFetch<{ seller: Seller }>(`/api/admin/sellers/${encodeURIComponent(sellerId)}`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
  return data.seller;
}
