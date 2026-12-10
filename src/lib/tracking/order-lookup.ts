"use client";

import type { Order, OrderRefund } from "@/types/store";

const SESSION_KEY = "ogobest-tracking-session";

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
