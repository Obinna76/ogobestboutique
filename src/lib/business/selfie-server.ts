import "server-only";
import { randomUUID } from "node:crypto";
import { v2 as cloudinary } from "cloudinary";
import { getAdminDb } from "@/lib/firebase/admin";
import {
  SELFIE_CHALLENGES,
  SELFIE_FRAME_COUNT,
  type SelfieChallenge,
  type SelfieRecord,
  type SelfieSubmit,
} from "@/lib/business/selfie-schema";

export const SELFIE_FOLDER = "ogobest/selfies";
const CHALLENGES_COLLECTION = "selfieChallenges";
const CHALLENGE_LIFETIME_MS = 5 * 60 * 1000;
/** The business records that can hold a selfie. A person may hold more than one role. */
const BUSINESS_COLLECTIONS = ["riders", "sellers", "collectionOfficers"] as const;

function requireDb() {
  const db = getAdminDb();
  if (!db) throw new Error("Firebase is not configured.");
  return db;
}

function configureCloudinary() {
  cloudinary.config({
    cloud_name: process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

/** The Cloudinary public id a frame must use. The name is fixed by the nonce and frame number. */
export function selfieFramePublicId(nonce: string, index: number): string {
  return `${SELFIE_FOLDER}/${nonce}-${index}`;
}

/** Starts a selfie check: a one-time nonce and the challenges, in a random order. */
export async function issueSelfieChallenge(uid: string): Promise<{ nonce: string; challenges: SelfieChallenge[] }> {
  const nonce = randomUUID();
  const challenges = [...SELFIE_CHALLENGES].sort(() => Math.random() - 0.5);
  await requireDb().collection(CHALLENGES_COLLECTION).doc(nonce).set({
    uid,
    challenges,
    used: false,
    expiresAt: Date.now() + CHALLENGE_LIFETIME_MS,
  });
  return { nonce, challenges };
}

/**
 * Checks a submitted selfie and uses up its nonce. Returns the record to store, or an error message.
 * The frames must be the ones this nonce was issued for, and they must exist on Cloudinary.
 */
export async function acceptSelfie(
  uid: string,
  submit: SelfieSubmit,
): Promise<{ ok: true; selfie: SelfieRecord } | { ok: false; error: string }> {
  configureCloudinary();
  const expected = Array.from({ length: SELFIE_FRAME_COUNT }, (_, i) => selfieFramePublicId(submit.nonce, i));
  if (submit.frames.some((id, i) => id !== expected[i])) {
    return { ok: false, error: "The selfie frames do not match this check. Take the selfie again." };
  }
  for (const publicId of expected) {
    try {
      await cloudinary.api.resource(publicId, { type: "authenticated" });
    } catch {
      return { ok: false, error: "We could not receive your selfie. Take it again." };
    }
  }

  const db = requireDb();
  const ref = db.collection(CHALLENGES_COLLECTION).doc(submit.nonce);
  const used = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return null;
    const data = snap.data() as { uid: string; challenges: SelfieChallenge[]; used: boolean; expiresAt: number };
    if (data.uid !== uid || data.used || Date.now() > data.expiresAt) return null;
    tx.update(ref, { used: true });
    return data.challenges;
  });
  if (!used) return { ok: false, error: "The selfie check expired. Take it again." };

  return {
    ok: true,
    selfie: { challenges: used, frames: expected, capturedAt: new Date().toISOString() },
  };
}

/** Whether this account has a business record that is still missing a selfie. */
export async function selfieStatus(uid: string): Promise<{ required: boolean }> {
  const db = requireDb();
  const snaps = await Promise.all(BUSINESS_COLLECTIONS.map((c) => db.collection(c).doc(uid).get()));
  const required = snaps.some((snap) => snap.exists && !(snap.data() as { selfie?: SelfieRecord }).selfie);
  return { required };
}

/** Stores the selfie on every business record this account already has. */
export async function attachSelfieToExisting(uid: string, selfie: SelfieRecord): Promise<void> {
  const db = requireDb();
  const now = new Date().toISOString();
  for (const collection of BUSINESS_COLLECTIONS) {
    const ref = db.collection(collection).doc(uid);
    const snap = await ref.get();
    if (snap.exists) await ref.update({ selfie, updatedAt: now });
  }
}

/** Short-lived links to the private frames, for admin review only. */
export function selfieImageUrls(publicIds: string[]): string[] {
  configureCloudinary();
  return publicIds.map((publicId) =>
    cloudinary.url(publicId, { type: "authenticated", sign_url: true, secure: true }),
  );
}

/** Thrown when an admin tries to approve an applicant who has not taken a selfie. */
export class SelfieRequiredError extends Error {
  constructor() {
    super("This applicant has not taken their live selfie yet. Ask them to take it first.");
    this.name = "SelfieRequiredError";
  }
}

/** Approval needs a selfie on the record. */
export function assertSelfieForApproval(record: { selfie?: unknown }): void {
  if (!record.selfie) throw new SelfieRequiredError();
}
