"use client";

import type { Order, OrderRefund } from "@/types/store";
import { getClientAuth } from "@/lib/firebase/client";

const SESSION_KEY = "ogobest-tracking-session";

/** GET for the signed-in user's own orders. Throws when not signed in. */
async function fetchWithSession<T>(path: string): Promise<T> {
  const user = getClientAuth().currentUser;
  if (!user) throw new Error("Please log in first.");
  const token = await user.getIdToken();
  const response = await fetch(path, { headers: { Authorization: `Bearer ${token}` } });
  const data = (await response.json().catch(() => ({}))) as { error?: string } & T;
  if (!response.ok) throw new Error(data.error ?? "Could not load your orders.");
  return data;
}

/** The signed-in user's orders, newest first. No order code or phone needed. */
export async function fetchMyOrders(): Promise<Order[]> {
  const data = await fetchWithSession<{ orders: Order[] }>("/api/orders/mine");
  return data.orders;
}

/** One of the signed-in user's orders. Rejects when it isn't theirs. */
export async function fetchMyOrder(orderId: string): Promise<Order> {
  const data = await fetchWithSession<{ order: Order }>(`/api/orders/mine/${encodeURIComponent(orderId)}`);
  return data.order;
}

interface TrackingSession {
  orderCode: string;
  phone: string;
}

export async function lookupOrder(orderCode: string, phone: string): Promise<Order> {
  const response = await fetch("/api/orders/lookup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ orderCode, phone }),
  });
  const data = (await response.json()) as { order?: Order; error?: string };
  if (!response.ok || !data.order) {
    throw new Error(data.error ?? "Order not found.");
  }
  return data.order;
}

/** Remembers the last successful lookup so the order detail page can reload it. */
export function saveTrackingSession(session: TrackingSession): void {
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // Storage can be unavailable (private mode); the detail page will ask for lookup again.
  }
}

export function getTrackingSession(): TrackingSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as TrackingSession) : null;
  } catch {
    return null;
  }
}

/** Customer confirms receipt. Returns the completion time. */
export async function confirmOrderReceived(orderCode: string, phone: string): Promise<string> {
  const response = await fetch("/api/orders/received", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ orderCode, phone }),
  });
  const data = (await response.json().catch(() => ({}))) as { completedAt?: string; error?: string };
  if (!response.ok || !data.completedAt) {
    throw new Error(data.error ?? "Could not confirm receipt. Try again.");
  }
  return data.completedAt;
}

export interface PublicBank {
  name: string;
  code: string;
}

export async function fetchPublicBanks(): Promise<PublicBank[]> {
  const response = await fetch("/api/banks");
  const data = (await response.json().catch(() => ({}))) as { banks?: PublicBank[]; error?: string };
  if (!response.ok || !data.banks) throw new Error(data.error ?? "Could not load banks.");
  return data.banks;
}

/** Customer sends the bank account for a refund. Returns the updated refund. */
export async function submitRefundDetails(input: {
  orderCode: string;
  phone: string;
  refundId: string;
  bankCode: string;
  bankName: string;
  accountNumber: string;
}): Promise<OrderRefund> {
  const response = await fetch("/api/orders/refund-details", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = (await response.json().catch(() => ({}))) as { refund?: OrderRefund; error?: string };
  if (!response.ok || !data.refund) throw new Error(data.error ?? "Could not send your bank details.");
  return data.refund;
}
