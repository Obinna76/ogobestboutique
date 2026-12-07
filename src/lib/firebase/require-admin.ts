import "server-only";
import { getAdminAuth } from "@/lib/firebase/admin";

export type AdminCheck =
  | { ok: true; uid: string }
  | { ok: false; status: number; error: string };

/**
 * Verifies the `Authorization: Bearer <Firebase ID token>` header and checks
 * for the `admin: true` custom claim.
 */
export async function verifyAdminRequest(request: Request): Promise<AdminCheck> {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  const auth = getAdminAuth();
  if (!auth) {
    return { ok: false, status: 503, error: "Firebase is not configured." };
  }
  if (!token) {
    return { ok: false, status: 401, error: "Unauthorized" };
  }
  try {
    const decoded = await auth.verifyIdToken(token);
    if (decoded.admin !== true) {
      return { ok: false, status: 403, error: "Forbidden" };
    }
    return { ok: true, uid: decoded.uid };
  } catch {
    return { ok: false, status: 401, error: "Unauthorized" };
  }
}
