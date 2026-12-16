import "server-only";
import { getAdminAuth } from "@/lib/firebase/admin";
import { ACCOUNT_TYPE_CLAIM, ACCOUNT_TYPE_PARTNER } from "@/lib/partner/account-type";

export type UserCheck =
  | { ok: true; uid: string; email: string; isPartner: boolean }
  | { ok: false; status: number; error: string };

/**
 * "any": any signed-in account.
 * "customer": buyers only. Partner accounts are refused (shopping, likes, orders).
 * "partner": partner accounts only. Customer accounts are refused (applications).
 */
export type UserScope = "any" | "customer" | "partner";

export const PARTNER_CANNOT_SHOP =
  "A registered business cannot shop. Sign in with your customer account to buy or like products.";
export const CUSTOMER_CANNOT_APPLY =
  "To sell or run a centre, register a business with a different email on the Business page.";

/** Verifies `Authorization: Bearer <Firebase ID token>` for a signed-in user, limited by account type. */
export async function verifyUserRequest(request: Request, scope: UserScope = "any"): Promise<UserCheck> {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  const auth = getAdminAuth();
  if (!auth) {
    return { ok: false, status: 503, error: "Firebase is not configured." };
  }
  if (!token) {
    return { ok: false, status: 401, error: "Please log in to continue." };
  }
  try {
    const decoded = await auth.verifyIdToken(token);
    const isPartner = decoded[ACCOUNT_TYPE_CLAIM] === ACCOUNT_TYPE_PARTNER;
    if (scope === "customer" && isPartner) {
      return { ok: false, status: 403, error: PARTNER_CANNOT_SHOP };
    }
    if (scope === "partner" && !isPartner) {
      return { ok: false, status: 403, error: CUSTOMER_CANNOT_APPLY };
    }
    return { ok: true, uid: decoded.uid, email: decoded.email ?? "", isPartner };
  } catch {
    return { ok: false, status: 401, error: "Your session expired. Please log in again." };
  }
}
