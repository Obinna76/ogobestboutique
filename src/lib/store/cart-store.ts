"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { CartItem } from "@/types/store";

interface CartState {
  items: CartItem[];
  isDrawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  toggleDrawer: () => void;
  addItem: (item: CartItem) => void;
  updateQuantity: (sku: string, quantity: number) => void;
  removeItem: (sku: string) => void;
  clearCart: () => void;
}

/**
 * Persistent Zustand store for the shopping cart and slide-over cart drawer.
 * Items are uniquely keyed by variant SKU (`Size x Color`) and capped at `maxStock`.
 */
export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      isDrawerOpen: false,

      openDrawer: () => set({ isDrawerOpen: true }),
      closeDrawer: () => set({ isDrawerOpen: false }),
      toggleDrawer: () => set((state) => ({ isDrawerOpen: !state.isDrawerOpen })),

      addItem: (incoming) =>
        set((state) => {
          if (incoming.maxStock <= 0) return state;

          const existingIndex = state.items.findIndex(
            (item) => item.sku === incoming.sku,
          );

          if (existingIndex >= 0) {
            const updated = [...state.items];
            const current = updated[existingIndex];
            const nextQty = Math.min(
              current.quantity + incoming.quantity,
              incoming.maxStock,
            );
            updated[existingIndex] = {
              ...current,
              quantity: nextQty,
              maxStock: incoming.maxStock,
              unitPriceKobo: incoming.unitPriceKobo,
            };
            return { items: updated, isDrawerOpen: true };
          }

          return {
            items: [
              ...state.items,
              {
                ...incoming,
                quantity: Math.min(Math.max(1, incoming.quantity), incoming.maxStock),
              },
            ],
            isDrawerOpen: true,
          };
        }),

      updateQuantity: (sku, quantity) =>
        set((state) => {
          if (quantity <= 0) {
            return {
              items: state.items.filter((item) => item.sku !== sku),
            };
          }
          return {
            items: state.items.map((item) =>
              item.sku === sku
                ? { ...item, quantity: Math.min(quantity, item.maxStock) }
                : item,
            ),
          };
        }),

      removeItem: (sku) =>
        set((state) => ({
          items: state.items.filter((item) => item.sku !== sku),
        })),

      clearCart: () => set({ items: [] }),
    }),
    {
      name: "ogobest-cart-storage",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ items: state.items }),
    },
  ),
);

export const selectCartCount = (state: CartState): number =>
  state.items.reduce((sum, item) => sum + item.quantity, 0);

export const selectCartSubtotalKobo = (state: CartState): number =>
  state.items.reduce((sum, item) => sum + item.unitPriceKobo * item.quantity, 0);
