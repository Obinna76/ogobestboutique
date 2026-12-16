"use client";

import { create } from "zustand";
import { ACCOUNT_TYPE_CLAIM, ACCOUNT_TYPE_PARTNER } from "@/lib/partner/account-type";
import { onAuthStateChanged, type User } from "firebase/auth";
import { collection, onSnapshot, type Unsubscribe } from "firebase/firestore";
import { getClientAuth, getClientDb, isFirebaseClientConfigured } from "@/lib/firebase/client";
import {
  ensureProfile,
  getProfile,
  isRegistering,
  type UserProfile,
} from "@/lib/firebase/account";

export type AuthView = "login" | "signup" | "reset" | "phone";
type AuthStatus = "loading" | "signed_out" | "signed_in";

interface AccountState {
  status: AuthStatus;
  user: User | null;
  profile: UserProfile | null;
  isAdmin: boolean;
  /** Partner accounts (rider, seller, collection officer) cannot shop. */
  isPartner: boolean;
  likedIds: string[];
  /** Like totals returned by the server after a like, keyed by product id. */
  countOverrides: Record<string, number>;
  authOpen: boolean;
  authView: AuthView;
  /** Email typed into the newsletter band, pre-filled on the sign-up form. */
  signupEmail: string;
  /** A like the visitor made while signed out. Applied as soon as they sign in. */
  pendingLikeId: string | null;
  welcomeOpen: boolean;

  init: () => () => void;
  openAuth: (view?: AuthView, email?: string) => void;
  closeAuth: () => void;
  closeWelcome: () => void;
  /**
   * Call after a sign-in or sign-up finishes to load the account state.
   * `welcome` shows the thank-you popup (used after a new registration).
   */
  finishSignIn: (user: User, options?: { welcome?: boolean }) => Promise<void>;
  /**
   * Heart button: signed-out visitors get the login popup; signed-in users toggle the like.
   * `baseTotal` is the product's like total as last loaded, used for the instant count.
   */
  toggleLike: (productId: string, baseTotal: number) => void;
}

let unsubscribeLikes: Unsubscribe | null = null;

function stopLikesListener() {
  unsubscribeLikes?.();
  unsubscribeLikes = null;
}

function startLikesListener(uid: string, onIds: (ids: string[]) => void) {
  stopLikesListener();
  unsubscribeLikes = onSnapshot(
    collection(getClientDb(), "users", uid, "likes"),
    (snap) => onIds(snap.docs.map((d) => d.id)),
    (error) => console.error("[account] likes listener", error),
  );
}

export const useAccountStore = create<AccountState>()((set, get) => {
  async function setLike(productId: string, liked: boolean, baseTotal = 0) {
    const user = getClientAuth().currentUser;
    if (!user) return;

    // Apply the change to the heart and the count right away; the server confirms below.
    const previousLikedIds = get().likedIds;
    const previousOverride = get().countOverrides[productId];
    const shownBefore = previousOverride ?? baseTotal;
    const optimistic = liked
      ? [...previousLikedIds.filter((id) => id !== productId), productId]
      : previousLikedIds.filter((id) => id !== productId);
    set((state) => ({
      likedIds: optimistic,
      countOverrides: {
        ...state.countOverrides,
        [productId]: Math.max(0, shownBefore + (liked ? 1 : -1)),
      },
    }));

    try {
      const token = await user.getIdToken();
      const response = await fetch(`/api/likes/${encodeURIComponent(productId)}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ liked }),
      });
      const data = (await response.json()) as { likeTotal?: number; error?: string };
      if (!response.ok || typeof data.likeTotal !== "number") {
        throw new Error(data.error ?? "Could not save your like.");
      }
      set((state) => ({
        countOverrides: { ...state.countOverrides, [productId]: data.likeTotal as number },
      }));
    } catch (error) {
      console.error("[account] like failed", error);
      set((state) => {
        const countOverrides = { ...state.countOverrides };
        if (previousOverride === undefined) {
          delete countOverrides[productId];
        } else {
          countOverrides[productId] = previousOverride;
        }
        return { likedIds: previousLikedIds, countOverrides };
      });
    }
  }

  async function loadAccount(user: User, welcome = false) {
    let profile = await getProfile(user.uid);
    if (!profile || !profile.email) {
      await ensureProfile(user);
      profile = await getProfile(user.uid);
    }
    const token = await user.getIdTokenResult();

    startLikesListener(user.uid, (likedIds) => set({ likedIds }));
    set({
      status: "signed_in",
      user,
      profile,
      isAdmin: token.claims.admin === true,
      isPartner: token.claims[ACCOUNT_TYPE_CLAIM] === ACCOUNT_TYPE_PARTNER,
    });

    const pending = get().pendingLikeId;
    if (pending) {
      set({ pendingLikeId: null });
      await setLike(pending, true);
    }

    // Partners give their phone and state on their application, so no profile popup for them.
    if (token.claims[ACCOUNT_TYPE_CLAIM] === ACCOUNT_TYPE_PARTNER || (profile?.phone && profile?.state)) {
      set({ authOpen: false, welcomeOpen: welcome });
    } else {
      // Google accounts and older accounts need a phone number and state before continuing.
      set({ authOpen: true, authView: "phone" });
    }
  }

  return {
    status: "loading",
    user: null,
    profile: null,
    isAdmin: false,
    isPartner: false,
    likedIds: [],
    countOverrides: {},
    authOpen: false,
    authView: "login",
    signupEmail: "",
    pendingLikeId: null,
    welcomeOpen: false,

    init: () => {
      if (!isFirebaseClientConfigured()) {
        set({ status: "signed_out" });
        return () => {};
      }

      const unsubscribeAuth = onAuthStateChanged(getClientAuth(), (user) => {
        if (!user) {
          stopLikesListener();
          set({
            status: "signed_out",
            user: null,
            profile: null,
            isAdmin: false,
            likedIds: [],
            countOverrides: {},
          });
          return;
        }
        // Sign-up saves the profile and then calls finishSignIn itself.
        if (isRegistering()) return;
        void get().finishSignIn(user);
      });

      return () => {
        unsubscribeAuth();
        stopLikesListener();
      };
    },

    openAuth: (view = "login", email = "") =>
      set({ authOpen: true, authView: view, signupEmail: email }),

    closeAuth: () => set({ authOpen: false, pendingLikeId: null }),

    closeWelcome: () => set({ welcomeOpen: false }),

    finishSignIn: async (user, options) => {
      try {
        await loadAccount(user, options?.welcome === true);
      } catch (error) {
        console.error("[account] could not load account", error);
        set({ status: "signed_in", user, profile: null });
      }
    },

    toggleLike: (productId, baseTotal) => {
      const state = get();
      if (state.status === "loading") return;
      if (!state.user) {
        set({ pendingLikeId: productId, authOpen: true, authView: "login" });
        return;
      }
      void setLike(productId, !state.likedIds.includes(productId), baseTotal);
    },
  };
});
