import "server-only";
import { assertSelfieForApproval } from "@/lib/business/selfie-server";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";
import type { CollectionOfficer, RiderStatus } from "@/types/store";
import type { OfficerApplicationInput, OfficerProfileInput } from "@/lib/officers/schema";
import type { SelfieRecord } from "@/lib/business/selfie-schema";

export const OFFICERS_COLLECTION = "collectionOfficers";
export const OFFICER_CLAIM = "collectionOfficer";

function requireDb() {
  const db = getAdminDb();
  if (!db) throw new Error("Firebase is not configured.");
  return db;
}

export async function getOfficerById(uid: string): Promise<CollectionOfficer | null> {
  const snap = await requireDb().collection(OFFICERS_COLLECTION).doc(uid).get();
  if (!snap.exists) return null;
  return { ...(snap.data() as Omit<CollectionOfficer, "id">), id: snap.id };
}

export async function createOfficerApplication(input: {
  uid: string;
  email: string;
  application: OfficerApplicationInput;
  selfie: SelfieRecord;
}): Promise<CollectionOfficer> {
  const now = new Date().toISOString();
  const officer: CollectionOfficer = {
    id: input.uid,
    email: input.email,
    name: input.application.name,
    phone: input.application.phone,
    whatsappNumber: input.application.whatsappNumber,
    state: input.application.state,
    status: "pending",
    selfie: input.selfie,
    createdAt: now,
    updatedAt: now,
  };
  await requireDb().collection(OFFICERS_COLLECTION).doc(input.uid).create(officer);
  return officer;
}

/** An officer updates their own name and WhatsApp number. */
export async function updateOfficerProfile(uid: string, input: OfficerProfileInput): Promise<CollectionOfficer | null> {
  const ref = requireDb().collection(OFFICERS_COLLECTION).doc(uid);
  const snap = await ref.get();
  if (!snap.exists) return null;
  await ref.update({
    name: input.name,
    phone: input.phone,
    whatsappNumber: input.whatsappNumber,
    updatedAt: new Date().toISOString(),
  });
  return getOfficerById(uid);
}

export async function listOfficers(): Promise<CollectionOfficer[]> {
  const snap = await requireDb().collection(OFFICERS_COLLECTION).get();
  return snap.docs.map((d) => ({ ...(d.data() as Omit<CollectionOfficer, "id">), id: d.id }));
}

/** Approve or reject. Approval grants the `collectionOfficer` claim; rejection removes it. */
export async function setOfficerStatus(uid: string, status: Exclude<RiderStatus, "pending">): Promise<CollectionOfficer | null> {
  const auth = getAdminAuth();
  if (!auth) throw new Error("Firebase is not configured.");
  const ref = requireDb().collection(OFFICERS_COLLECTION).doc(uid);
  const snap = await ref.get();
  if (!snap.exists) return null;

  if (status === "approved") assertSelfieForApproval(snap.data() ?? {});
  const user = await auth.getUser(uid);
  const claims = { ...user.customClaims };
  if (status === "approved") claims[OFFICER_CLAIM] = true;
  else delete claims[OFFICER_CLAIM];
  await auth.setCustomUserClaims(uid, claims);

  const now = new Date().toISOString();
  await ref.update({ status, updatedAt: now });
  return { ...(snap.data() as Omit<CollectionOfficer, "id">), id: uid, status, updatedAt: now };
}
