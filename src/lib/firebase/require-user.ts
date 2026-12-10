import "server-only";
import { getAdminAuth } from "@/lib/firebase/admin";

export type UserCheck =
  | { ok: true; uid: string; email: string }
  | { ok: false; status: number; error: string };

/** Verifies `Authorization: Bearer <Firebase ID token>` for any signed-in user. */
export async function verifyUserRequest(request: Request): Promise<UserCheck> {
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
    return { ok: true, uid: decoded.uid, email: decoded.email ?? "" };
  } catch {
    return { ok: false, status: 401, error: "Your session expired. Please log in again." };
  }
}
