import "server-only";
import { getAdminAuth } from "@/lib/firebase/admin";

export type RiderCheck = { ok: true; uid: string } | { ok: false; status: number; error: string };

/** Verifies the Bearer token and the `rider: true` custom claim. */
export async function verifyRiderRequest(request: Request): Promise<RiderCheck> {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  const auth = getAdminAuth();
  if (!auth) return { ok: false, status: 503, error: "Firebase is not configured." };
  if (!token) return { ok: false, status: 401, error: "Please log in." };
  try {
    const decoded = await auth.verifyIdToken(token);
    if (decoded.rider !== true) return { ok: false, status: 403, error: "This account is not a rider." };
    return { ok: true, uid: decoded.uid };
  } catch {
    return { ok: false, status: 401, error: "Your session expired. Please log in again." };
  }
}
