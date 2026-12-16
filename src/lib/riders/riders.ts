import "server-only";
import { assertSelfieForApproval } from "@/lib/business/selfie-server";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";
import type { Rider, RiderStatus } from "@/types/store";
import type { RiderApplicationInput, RiderProfileInput } from "@/lib/riders/schema";
import type { SelfieRecord } from "@/lib/business/selfie-schema";
import { FieldValue } from "firebase-admin/firestore";

export const RIDERS_COLLECTION = "riders";

function requireDb() {
  const db = getAdminDb();
  if (!db) throw new Error("Firebase is not configured.");
  return db;
}

/** Riders saved before applications existed have no status; they count as approved. */
export function effectiveStatus(rider: Pick<Rider, "status">): RiderStatus {
  return rider.status ?? "approved";
}

export async function getRiderById(uid: string): Promise<Rider | null> {
  const snap = await requireDb().collection(RIDERS_COLLECTION).doc(uid).get();
  if (!snap.exists) return null;
  return { ...(snap.data() as Omit<Rider, "id">), id: snap.id };
}

export async function createRiderApplication(input: {
  uid: string;
  email: string;
  application: RiderApplicationInput;
  selfie: SelfieRecord;
}): Promise<Rider> {
  const now = new Date().toISOString();
  const rider: Rider = {
    id: input.uid,
    email: input.email,
    name: input.application.name,
    whatsappNumber: input.application.whatsappNumber,
    state: input.application.state,
    vehicleType: input.application.vehicleType,
    ...(input.application.plateNumber ? { plateNumber: input.application.plateNumber } : {}),
    phone: input.application.phone,
    status: "pending",
    selfie: input.selfie,
    createdAt: now,
    updatedAt: now,
  };
  await requireDb().collection(RIDERS_COLLECTION).doc(input.uid).create(rider);
  return rider;
}

/** A rider updates their own details. Only the fields in riderProfileSchema change. */
export async function updateRiderProfile(uid: string, input: RiderProfileInput): Promise<Rider | null> {
  const ref = requireDb().collection(RIDERS_COLLECTION).doc(uid);
  const snap = await ref.get();
  if (!snap.exists) return null;
  const now = new Date().toISOString();
  const changes = {
    name: input.name,
    whatsappNumber: input.whatsappNumber,
    phone: input.phone,
    vehicleType: input.vehicleType,
    plateNumber: input.plateNumber ? input.plateNumber : FieldValue.delete(),
    updatedAt: now,
  };
  await ref.update(changes);
  return getRiderById(uid);
}

export async function listRiders(): Promise<Rider[]> {
  const snap = await requireDb().collection(RIDERS_COLLECTION).get();
  return snap.docs.map((d) => ({ ...(d.data() as Omit<Rider, "id">), id: d.id }));
}

/** Approve or reject. Approval grants the `rider` claim; rejection removes it. */
export async function setRiderStatus(uid: string, status: RiderStatus): Promise<Rider | null> {
  const auth = getAdminAuth();
  if (!auth) throw new Error("Firebase is not configured.");
  const db = requireDb();
  const ref = db.collection(RIDERS_COLLECTION).doc(uid);
  const snap = await ref.get();
  if (!snap.exists) return null;

  if (status === "approved") assertSelfieForApproval(snap.data() ?? {});
  const user = await auth.getUser(uid);
  const claims = { ...user.customClaims };
  if (status === "approved") claims.rider = true;
  else delete claims.rider;
  await auth.setCustomUserClaims(uid, claims);

  const now = new Date().toISOString();
  await ref.update({ status, updatedAt: now });
  return { ...(snap.data() as Omit<Rider, "id">), id: uid, status, updatedAt: now };
}
