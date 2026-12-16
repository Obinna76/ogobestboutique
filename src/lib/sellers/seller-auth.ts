import "server-only";
import { verifyUserRequest } from "@/lib/firebase/require-user";
import { getSellerById } from "@/lib/sellers/sellers";
import type { Seller } from "@/types/store";

export type SellerCheck =
  | { ok: true; seller: Seller }
  | { ok: false; status: number; error: string };

/** Signed-in user who is an approved seller. Used by every seller API route. */
export async function authorizeApprovedSeller(request: Request): Promise<SellerCheck> {
  const user = await verifyUserRequest(request);
  if (!user.ok) return { ok: false, status: user.status, error: user.error };

  const seller = await getSellerById(user.uid);
  if (!seller) return { ok: false, status: 403, error: "Register a business first." };
  if (seller.status !== "approved") {
    return { ok: false, status: 403, error: "Your seller account is not approved yet." };
  }
  return { ok: true, seller };
}
