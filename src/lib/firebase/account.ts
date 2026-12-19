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
  /** WhatsApp number used to contact the customer about orders. Falls back to phone for older accounts. */
  whatsapp: string;
  /** Nigerian state id. Required before checkout. Empty for accounts that haven't chosen one yet. */
  state: string;
  /** Street address and landmark, used to pre-fill checkout. Empty until the customer adds one. */
  address: string;
  /** Nearest bus stop or landmark, so the rider can find the delivery address. Empty for older accounts. */
  nearestBusStop: string;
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
  const phone = typeof data.phone === "string" ? data.phone : "";
  return {
    name: typeof data.name === "string" ? data.name : "",
    email: typeof data.email === "string" ? data.email : "",
    phone,
    whatsapp: typeof data.whatsapp === "string" && data.whatsapp ? data.whatsapp : phone,
    state: typeof data.state === "string" ? data.state : "",
    address: typeof data.address === "string" ? data.address : "",
    nearestBusStop: typeof data.nearestBusStop === "string" ? data.nearestBusStop : "",
  };
}

/** Saves the customer's delivery address, used to pre-fill checkout. */
export async function saveDeliveryAddress(uid: string, address: string): Promise<void> {
  const cleaned = address.trim().slice(0, 300);
  if (cleaned.length > 0 && cleaned.length < 5) throw new Error("Enter a full delivery address with a landmark.");
  await setDoc(profileRef(uid), { address: cleaned, updatedAt: new Date().toISOString() }, { merge: true });
}

/** Saves the nearest bus stop or landmark for the delivery address. */
export async function saveNearestBusStop(uid: string, busStop: string): Promise<void> {
  const cleaned = busStop.trim().slice(0, 120);
  if (cleaned.length < 3) throw new Error("Enter the nearest bus stop to your address.");
  await setDoc(profileRef(uid), { nearestBusStop: cleaned, updatedAt: new Date().toISOString() }, { merge: true });
}

/** Saves the customer's state (the shop filter and checkout use it). */
export async function saveState(uid: string, state: string): Promise<void> {
  await setDoc(profileRef(uid), { state, updatedAt: new Date().toISOString() }, { merge: true });
}

/** Normalises phone and WhatsApp numbers. Empty stays empty; anything else must be a valid Nigerian number. */
function cleanContactNumbers(phone: string, whatsapp: string): { phone: string; whatsapp: string } {
  const cleanPhone = phone.trim() === "" ? "" : normalizeNigerianPhone(phone);
  if (cleanPhone === null) throw new Error("Enter a valid Nigerian phone number, e.g. 08012345678.");
  const cleanWhatsapp = whatsapp.trim() === "" ? cleanPhone : normalizeNigerianPhone(whatsapp);
  if (cleanWhatsapp === null) throw new Error("Enter a valid WhatsApp number, e.g. 08012345678.");
  return { phone: cleanPhone, whatsapp: cleanWhatsapp };
}

/** Saves the customer's phone and WhatsApp numbers (used by the Google one-more-step view and the account page). */
export async function saveContactNumbers(uid: string, phone: string, whatsapp: string): Promise<void> {
  const clean = cleanContactNumbers(phone, whatsapp);
  await setDoc(profileRef(uid), { ...clean, updatedAt: new Date().toISOString() }, { merge: true });
}

/** Saves the customer's own name, phone, WhatsApp and address. Email is set by sign-in and is not changed here. */
export async function saveProfileDetails(
  uid: string,
  details: { name: string; phone: string; whatsapp: string; address: string; nearestBusStop: string },
): Promise<UserProfile> {
  const { phone, whatsapp } = cleanContactNumbers(details.phone, details.whatsapp);
  const name = details.name.trim();
  if (name.length < 2) throw new Error("Enter your full name.");
  const address = details.address.trim().slice(0, 300);
  if (address.length > 0 && address.length < 5) throw new Error("Enter a full delivery address with a landmark.");
  const nearestBusStop = details.nearestBusStop.trim().slice(0, 120);
  await setDoc(
    profileRef(uid),
    { name, phone, whatsapp, address, nearestBusStop, updatedAt: new Date().toISOString() },
    { merge: true },
  );
  const saved = await getProfile(uid);
  return saved ?? { name, email: "", phone, whatsapp, state: "", address, nearestBusStop };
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
    whatsapp: "",
    state: "",
    address: "",
    nearestBusStop: "",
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
  whatsapp: string;
  state: string;
  address: string;
  nearestBusStop: string;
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
      whatsapp: input.whatsapp || input.phone,
      state: input.state,
      address: input.address.trim().slice(0, 300),
      nearestBusStop: input.nearestBusStop.trim().slice(0, 120),
      createdAt: now,
      updatedAt: now,
    });
    // Welcome email with the saved details. Runs in the background: a failure never blocks sign-up.
    void sendWelcomeEmail(user);
    return user;
  } finally {
    registering = false;
  }
}

async function sendWelcomeEmail(user: User): Promise<void> {
  try {
    const token = await user.getIdToken();
    await fetch("/api/account/welcome", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    // Not critical: the account exists either way.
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
