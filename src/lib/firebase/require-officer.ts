import "server-only";
import { getAdminAuth } from "@/lib/firebase/admin";
import { OFFICER_CLAIM, getOfficerById } from "@/lib/officers/officers";

export type OfficerCheck =
  | { ok: true; uid: string; state: string }
  | { ok: false; status: number; error: string };

/**
 * Verifies the Bearer token, the `collectionOfficer` claim, and that the officer record is approved.
 * The state comes from the officer record, so a client can never pick a different state.
 */
export async function verifyOfficerRequest(request: Request): Promise<OfficerCheck> {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  const auth = getAdminAuth();
  if (!auth) return { ok: false, status: 503, error: "Firebase is not configured." };
  if (!token) return { ok: false, status: 401, error: "Please log in." };

  let uid: string;
  try {
    const decoded = await auth.verifyIdToken(token);
    if (decoded[OFFICER_CLAIM] !== true) return { ok: false, status: 403, error: "This account is not a collection officer." };
    uid = decoded.uid;
  } catch {
    return { ok: false, status: 401, error: "Your session expired. Please log in again." };
  }

  const officer = await getOfficerById(uid);
  if (!officer || officer.status !== "approved") {
    return { ok: false, status: 403, error: "Your collection officer application is not approved." };
  }
  return { ok: true, uid, state: officer.state };
}
