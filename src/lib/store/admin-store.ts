"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { MOCK_PRODUCTS } from "@/data/mock-catalog";
import { DEFAULT_BANK_TRANSFER } from "@/lib/constants/checkout";
import { STORE_INFO } from "@/lib/constants/store";
import { nairaToKobo } from "@/lib/utils/currency";
import type { Product, StoreSettings } from "@/types/store";

interface AdminStoreState {
  products: Product[];
  settings: StoreSettings;
  isDemoAuthenticated: boolean;
  setDemoAuthenticated: (value: boolean) => void;
  updateVariantStock: (productId: string, sku: string, stock: number) => void;
  toggleProductPublished: (productId: string) => void;
  addProduct: (product: Product) => void;
  updateSettings: (partial: Partial<StoreSettings>) => void;
}

const DEFAULT_SETTINGS: StoreSettings = {
  storeName: STORE_INFO.name,
  whatsappNumber: STORE_INFO.whatsappNumber,
  enuguDeliveryFeeKobo: nairaToKobo(2500),
  interstateDeliveryFeeKobo: nairaToKobo(5500),
  bankTransfer: DEFAULT_BANK_TRANSFER,
  announcementBanner: "Free pickup at Ogbete Main Market, Enugu (Mon–Sat, 8 AM–4 PM)",
  isStoreOpen: true,
};

/**
 * Admin catalog & settings store for Phase 8 UI.
 * TODO (Phase 5): Replace mutations with Firestore Admin API & Cloudinary signed uploads.
 */
export const useAdminStore = create<AdminStoreState>()(
  persist(
    (set) => ({
      products: MOCK_PRODUCTS,
      settings: DEFAULT_SETTINGS,
      isDemoAuthenticated: true,

      setDemoAuthenticated: (value) => set({ isDemoAuthenticated: value }),

      updateVariantStock: (productId, sku, stock) =>
        set((state) => ({
          products: state.products.map((product) => {
            if (product.id !== productId) return product;
            return {
              ...product,
              updatedAt: new Date().toISOString(),
              variants: product.variants.map((variant) =>
                variant.sku === sku
                  ? { ...variant, stock: Math.max(0, stock) }
                  : variant,
              ),
            };
          }),
        })),

      toggleProductPublished: (productId) =>
        set((state) => ({
          products: state.products.map((product) =>
            product.id === productId
              ? {
                  ...product,
                  isPublished: !product.isPublished,
                  updatedAt: new Date().toISOString(),
                }
              : product,
          ),
        })),

      addProduct: (product) =>
        set((state) => ({
          products: [product, ...state.products],
        })),

      updateSettings: (partial) =>
        set((state) => ({
          settings: { ...state.settings, ...partial },
        })),
    }),
    {
      name: "ogobest-admin-storage",
      storage: createJSONStorage(() => localStorage),
    },
  ),
);
