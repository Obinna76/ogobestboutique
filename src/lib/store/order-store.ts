"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { MOCK_ORDERS } from "@/data/mock-orders";
import { TRACKING_STAGE_LABELS } from "@/lib/constants/store";
import type {
  CarrierInfo,
  Order,
  PaymentStatus,
  TrackingEvent,
  TrackingStatus,
} from "@/types/store";

interface OrderStoreState {
  orders: Order[];
  saveOrder: (order: Order) => void;
  getOrderById: (id: string) => Order | undefined;
  findOrderByCodeAndPhone: (orderCode: string, phone: string) => Order | undefined;
  updatePaymentStatus: (orderId: string, paymentStatus: PaymentStatus) => void;
  pushTrackingCheckpoint: (params: {
    orderId: string;
    status: TrackingStatus;
    location: string;
    note?: string;
    estimatedDelivery?: string;
    carrierInfo?: CarrierInfo;
  }) => void;
}

function normalizePhone(phone: string): string {
  const digits = phone.replace(/[^\d]/g, "");
  return digits.slice(-10);
}

/**
 * Client-side order store used during UI-first phases (Phases 4, 7 & 8)
 * before Firestore checkout & tracking APIs are connected in Phases 5–6.
 * Seeded with `MOCK_ORDERS` so admin tracking edits immediately reflect on `/track`.
 */
export const useOrderStore = create<OrderStoreState>()(
  persist(
    (set, get) => ({
      orders: MOCK_ORDERS,

      saveOrder: (order) =>
        set((state) => ({
          orders: [order, ...state.orders.filter((o) => o.id !== order.id)],
        })),

      getOrderById: (id) =>
        get().orders.find(
          (o) =>
            o.id.toLowerCase() === id.toLowerCase() ||
            o.orderCode.toLowerCase() === id.toLowerCase(),
        ),

      findOrderByCodeAndPhone: (orderCode, phone) => {
        const cleanCode = orderCode.trim().toUpperCase();
        const cleanPhone = normalizePhone(phone);
        if (!cleanCode || cleanPhone.length < 7) return undefined;

        return get().orders.find(
          (o) =>
            o.orderCode.toUpperCase() === cleanCode &&
            normalizePhone(o.customer.phone) === cleanPhone,
        );
      },

      updatePaymentStatus: (orderId, paymentStatus) =>
        set((state) => ({
          orders: state.orders.map((order) => {
            if (order.id !== orderId) return order;
            const now = new Date().toISOString();
            return {
              ...order,
              paymentStatus,
              updatedAt: now,
            };
          }),
        })),

      pushTrackingCheckpoint: ({
        orderId,
        status,
        location,
        note,
        estimatedDelivery,
        carrierInfo,
      }) =>
        set((state) => ({
          orders: state.orders.map((order) => {
            if (order.id !== orderId) return order;
            const now = new Date().toISOString();
            const event: TrackingEvent = {
              status,
              title: TRACKING_STAGE_LABELS[status],
              location,
              note: note?.trim() || undefined,
              timestamp: now,
            };

            return {
              ...order,
              trackingStatus: status,
              currentLocation: location,
              estimatedDelivery:
                estimatedDelivery !== undefined
                  ? estimatedDelivery
                  : order.estimatedDelivery,
              carrierInfo: carrierInfo
                ? { ...order.carrierInfo, ...carrierInfo }
                : order.carrierInfo,
              trackingHistory: [event, ...order.trackingHistory],
              updatedAt: now,
            };
          }),
        })),
    }),
    {
      name: "ogobest-orders-storage",
      storage: createJSONStorage(() => localStorage),
      merge: (persistedState, currentState) => {
        const persisted = persistedState as Partial<OrderStoreState> | undefined;
        const existing = persisted?.orders ?? [];
        const existingIds = new Set(existing.map((o) => o.id));
        const merged = [
          ...existing,
          ...MOCK_ORDERS.filter((m) => !existingIds.has(m.id)),
        ];
        return { ...currentState, orders: merged };
      },
    },
  ),
);
