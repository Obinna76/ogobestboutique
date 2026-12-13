"use client";

import { create } from "zustand";
import { DEFAULT_BANK_TRANSFER } from "@/lib/constants/checkout";
import { STORE_INFO } from "@/lib/constants/store";
import {
  saveProduct,
  saveProductPublished,
  saveProductVariants,
  saveStoreSettings,
  sendClearAllOrders,
  sendOrderDelete,
  sendOrderUpdate,
  subscribeToAdminOrders,
  subscribeToAdminProducts,
  subscribeToStoreSettings,
} from "@/lib/data/admin-sync";
import { nairaToKobo } from "@/lib/utils/currency";
import type {
  CarrierInfo,
  Order,
  PaymentStatus,
  Product,
  StoreSettings,
  TrackingStatus,
} from "@/types/store";

interface AdminStoreState {
  products: Product[];
  productsLoaded: boolean;
  orders: Order[];
  settings: StoreSettings;
  syncError: string | null;
  startSync: () => () => void;
  updateVariantStock: (productId: string, sku: string, stock: number) => void;
  toggleProductPublished: (productId: string) => void;
  addProduct: (product: Product) => void;
  updateProduct: (product: Product) => void;
  updateSettings: (partial: Partial<StoreSettings>) => void;
  updatePaymentStatus: (orderId: string, paymentStatus: PaymentStatus) => void;
  /** Deletes one order. Rejects with a message if the server refuses. */
  deleteOrder: (orderId: string) => Promise<void>;
  /** Deletes every order. Resolves with the number removed. */
  clearAllOrders: () => Promise<number>;
  pushTrackingCheckpoint: (params: {
    orderId: string;
    status: TrackingStatus;
    location: string;
    note?: string;
    estimatedDelivery?: string;
    carrierInfo?: CarrierInfo;
  }) => void;
  handToTransport: (params: { orderId: string; carrierInfo: CarrierInfo; inTransitLocation: string }) => void;
}

export const DEFAULT_SETTINGS: StoreSettings = {
  storeName: STORE_INFO.name,
  whatsappNumber: STORE_INFO.whatsappNumber,
  enuguDeliveryFeeKobo: nairaToKobo(2500),
  interstateDeliveryFeeKobo: nairaToKobo(5500),
  bankTransfer: DEFAULT_BANK_TRANSFER,
  announcementBanner: "Free pickup at our Lagos head office or Enugu branch (Mon–Sat, 8 AM–4 PM)",
  isStoreOpen: true,
};

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Save failed.";
}

/**
 * Admin store backed by Firestore. Products, orders, and settings are live-synced.
 * Product and settings edits are written directly (rules allow admins only).
 * Order changes go through the server, because orders are read-only from the browser.
 */
export const useAdminStore = create<AdminStoreState>()((set, get) => {
  const report = (error: unknown) => {
    console.error("[admin-store]", error);
    set({ syncError: errorMessage(error) });
  };

  return {
    products: [],
    productsLoaded: false,
    orders: [],
    settings: DEFAULT_SETTINGS,
    syncError: null,

    startSync: () => {
      const onError = (error: Error) => report(error);
      const unsubProducts = subscribeToAdminProducts(
        (products) => set({ products, productsLoaded: true, syncError: null }),
        onError,
      );
      const unsubSettings = subscribeToStoreSettings(
        (settings) => set({ settings: settings ?? DEFAULT_SETTINGS }),
        onError,
      );
      const unsubOrders = subscribeToAdminOrders(
        (orders) => set({ orders }),
        onError,
      );
      return () => {
        unsubProducts();
        unsubSettings();
        unsubOrders();
      };
    },

    updateVariantStock: (productId, sku, stock) => {
      const product = get().products.find((p) => p.id === productId);
      if (!product) return;
      const variants = product.variants.map((variant) =>
        variant.sku === sku ? { ...variant, stock: Math.max(0, stock) } : variant,
      );
      saveProductVariants(productId, variants).catch(report);
    },

    toggleProductPublished: (productId) => {
      const product = get().products.find((p) => p.id === productId);
      if (!product) return;
      saveProductPublished(productId, !product.isPublished).catch(report);
    },

    addProduct: (product) => {
      saveProduct(product).catch(report);
    },

    updateProduct: (product) => {
      saveProduct({ ...product, updatedAt: new Date().toISOString() }).catch(report);
    },

    updateSettings: (partial) => {
      const next = { ...get().settings, ...partial };
      set({ settings: next });
      saveStoreSettings(next).catch(report);
    },

    deleteOrder: (orderId) => sendOrderDelete(orderId),

    clearAllOrders: () => sendClearAllOrders(),

    updatePaymentStatus: (orderId, paymentStatus) => {
      sendOrderUpdate(orderId, { type: "payment", paymentStatus }).catch(report);
    },

    handToTransport: ({ orderId, carrierInfo, inTransitLocation }) => {
      sendOrderUpdate(orderId, { type: "handed_to_transport", carrierInfo, inTransitLocation }).catch(report);
    },

    pushTrackingCheckpoint: ({ orderId, status, location, note, estimatedDelivery, carrierInfo }) => {
      sendOrderUpdate(orderId, {
        type: "checkpoint",
        status,
        location,
        note,
        estimatedDelivery,
        carrierInfo,
      }).catch(report);
    },
  };
});
