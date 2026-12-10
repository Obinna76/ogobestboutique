"use client";

import type { Order } from "@/types/store";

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
