"use client";

import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { getClientAuth, getClientDb } from "@/lib/firebase/client";

export interface UserProfile {
  name: string;
  email: string;
  phone: string;
  /** Nigerian state id. Required before checkout. Empty for accounts that haven't chosen one yet. */
  state: string;
}

// While a sign-up is in progress, the auth listener must not create a profile
// before the sign-up form has saved the phone number.
let registering = false;

export function isRegistering(): boolean {
  return registering;
}

/** Accepts 0803…, +234803…, or 234803… and returns +234 format, or null if invalid. */
export function normalizeNigerianPhone(input: string): string | null {
  const digits = input.replace(/[\s()-]/g, "");
  const match = digits.match(/^(?:\+?234|0)([789]\d{9})$/);
  return match ? `+234${match[1]}` : null;
}

function profileRef(uid: string) {
  return doc(getClientDb(), "users", uid);
}

export async function getProfile(uid: string): Promise<UserProfile | null> {
  const snap = await getDoc(profileRef(uid));
  if (!snap.exists()) return null;
  const data = snap.data();
  return {
    name: typeof data.name === "string" ? data.name : "",
    email: typeof data.email === "string" ? data.email : "",
    phone: typeof data.phone === "string" ? data.phone : "",
    state: typeof data.state === "string" ? data.state : "",
  };
}

/** Saves the customer's state (the shop filter and checkout use it). */
export async function saveState(uid: string, state: string): Promise<void> {
  await setDoc(profileRef(uid), { state, updatedAt: new Date().toISOString() }, { merge: true });
}

/** Creates a profile for accounts that have none yet (e.g. first Google sign-in). */
export async function ensureProfile(user: User): Promise<void> {
  const existing = await getProfile(user.uid);
  if (existing) {
    // Backfill the email for accounts saved before it was stored (e.g. Google sign-ins).
    if (!existing.email && user.email) {
      await setDoc(
        profileRef(user.uid),
        { email: user.email, updatedAt: new Date().toISOString() },
        { merge: true },
      );
    }
    return;
  }
  const now = new Date().toISOString();
  await setDoc(profileRef(user.uid), {
    name: user.displayName ?? "",
    email: user.email ?? "",
    phone: "",
    state: "",
    createdAt: now,
    updatedAt: now,
  });
}

export async function savePhone(uid: string, phone: string): Promise<void> {
  await setDoc(
    profileRef(uid),
    { phone, updatedAt: new Date().toISOString() },
    { merge: true },
  );
}

export async function signUpWithEmail(input: {
  name: string;
  email: string;
  phone: string;
  state: string;
  password: string;
}): Promise<User> {
  registering = true;
  try {
    const credential = await createUserWithEmailAndPassword(
      getClientAuth(),
      input.email.trim(),
      input.password,
    );
    const user = credential.user;
    await updateProfile(user, { displayName: input.name.trim() });
    const now = new Date().toISOString();
    await setDoc(profileRef(user.uid), {
      name: input.name.trim(),
      email: input.email.trim(),
      phone: input.phone,
      state: input.state,
      createdAt: now,
      updatedAt: now,
    });
    return user;
  } finally {
    registering = false;
  }
}

export async function logInWithEmail(email: string, password: string): Promise<User> {
  const credential = await signInWithEmailAndPassword(getClientAuth(), email.trim(), password);
  return credential.user;
}

export async function logInWithGoogle(): Promise<User> {
  const credential = await signInWithPopup(getClientAuth(), new GoogleAuthProvider());
  return credential.user;
}

export async function sendPasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(getClientAuth(), email.trim());
}

export async function logOut(): Promise<void> {
  await signOut(getClientAuth());
}

export function describeAuthError(error: unknown): string {
  const code = typeof error === "object" && error && "code" in error ? String(error.code) : "";
  switch (code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Incorrect email or password.";
    case "auth/email-already-in-use":
      return "An account with this email already exists. Try logging in.";
    case "auth/weak-password":
      return "Use a password of at least 6 characters.";
    case "auth/invalid-email":
      return "Enter a valid email address.";
    case "auth/missing-password":
      return "Enter your password.";
    case "auth/too-many-requests":
      return "Too many attempts. Wait a few minutes and try again.";
    case "auth/network-request-failed":
      return "Network error. Check your connection and try again.";
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
      return "Google sign-in was cancelled.";
    case "auth/popup-blocked":
      return "Your browser blocked the Google sign-in popup. Allow popups and try again.";
    case "auth/account-exists-with-different-credential":
      return "This email is already registered with a password. Log in with your email instead.";
    default:
      return error instanceof Error && error.message ? error.message : "Something went wrong. Please try again.";
  }
}
