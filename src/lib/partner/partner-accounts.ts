import "server-only";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";
import { ACCOUNT_TYPE_CLAIM, ACCOUNT_TYPE_PARTNER } from "@/lib/partner/account-type";
import { OFFICERS_COLLECTION } from "@/lib/officers/officers";
import { RIDERS_COLLECTION } from "@/lib/riders/riders";
import { SELLERS_COLLECTION } from "@/lib/sellers/sellers";

/** Adds the partner claim to an account, keeping its other claims. */
async function markPartner(uid: string): Promise<boolean> {
  const auth = getAdminAuth();
  if (!auth) throw new Error("Firebase is not configured.");
  const user = await auth.getUser(uid).catch(() => null);
  if (!user) return false;
  if (user.customClaims?.[ACCOUNT_TYPE_CLAIM] === ACCOUNT_TYPE_PARTNER) return false;
  await auth.setCustomUserClaims(uid, { ...user.customClaims, [ACCOUNT_TYPE_CLAIM]: ACCOUNT_TYPE_PARTNER });
  return true;
}

/**
 * One-time migration: accounts that already hold a rider, seller or collection officer record
 * were created as customers. Mark them as partners so they keep their workspace and lose shopping access.
 */
export async function markExistingPartnerAccounts(): Promise<{ updated: number; checked: number }> {
  const db = getAdminDb();
  if (!db) throw new Error("Firebase is not configured.");
  const uids = new Set<string>();
  for (const collection of [RIDERS_COLLECTION, SELLERS_COLLECTION, OFFICERS_COLLECTION]) {
    const snap = await db.collection(collection).select().get();
    snap.docs.forEach((doc) => uids.add(doc.id));
  }
  let updated = 0;
  for (const uid of uids) {
    if (await markPartner(uid)) updated += 1;
  }
  return { updated, checked: uids.size };
}

/** Creates a partner-only account with email and password. Customers cannot apply with it, and partners cannot shop. */
export async function createPartnerAccount(input: { name?: string; email: string; password: string }): Promise<string> {
  const auth = getAdminAuth();
  if (!auth) throw new Error("Firebase is not configured.");
  const user = await auth.createUser({
    email: input.email,
    password: input.password,
    displayName: input.name,
  });
  try {
    await auth.setCustomUserClaims(user.uid, { [ACCOUNT_TYPE_CLAIM]: ACCOUNT_TYPE_PARTNER });
  } catch (error) {
    // Do not leave an account that could later be used as a customer.
    await auth.deleteUser(user.uid).catch(() => undefined);
    throw error;
  }
  return user.uid;
}
