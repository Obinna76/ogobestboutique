import "server-only";
import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { getIntegrationReadiness } from "@/lib/utils/env";

let cachedDb: Firestore | null = null;

function getAdminApp(): App {
  const existing = getApps()[0];
  if (existing) return existing;

  return initializeApp({
    credential: cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      // .env stores the key with literal "\n" sequences; restore real newlines.
      privateKey: process.env.FIREBASE_PRIVATE_KEY?.split("\n").join("\n"),
    }),
  });
}

/**
 * Returns the server-side Firestore instance, or `null` when Firebase Admin
 * credentials are not configured yet (local dev falls back to mock data).
 */
export function getAdminDb(): Firestore | null {
  if (!getIntegrationReadiness().firebaseAdmin) return null;
  if (!cachedDb) cachedDb = getFirestore(getAdminApp());
  return cachedDb;
}

/** Server-side Firebase Auth, used to verify admin ID tokens on API routes. */
export function getAdminAuth(): Auth | null {
  if (!getIntegrationReadiness().firebaseAdmin) return null;
  return getAuth(getAdminApp());
}
