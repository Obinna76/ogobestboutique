"use client";

import { getClientAuth } from "@/lib/firebase/client";
import type { Promotion, PromotionInput } from "@/lib/promotions/types";

async function adminRequest<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const user = getClientAuth().currentUser;
  if (!user) throw new Error("Please sign in again.");
  const token = await user.getIdToken();
  const response = await fetch(path, {
    method: init?.method ?? "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init?.body !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
  const data = (await response.json().catch(() => ({}))) as { error?: string } & T;
  if (!response.ok) throw new Error(data.error ?? `Request failed (${response.status}).`);
  return data;
}

export async function fetchPromotions(): Promise<Promotion[]> {
  return (await adminRequest<{ promotions: Promotion[] }>("/api/admin/promotions")).promotions;
}

export async function savePromotion(id: string | null, input: PromotionInput): Promise<Promotion> {
  const data = id
    ? await adminRequest<{ promotion: Promotion }>(`/api/admin/promotions/${id}`, { method: "PUT", body: input })
    : await adminRequest<{ promotion: Promotion }>("/api/admin/promotions", { method: "POST", body: input });
  return data.promotion;
}

export async function deletePromotion(id: string): Promise<void> {
  await adminRequest(`/api/admin/promotions/${id}`, { method: "DELETE" });
}

export async function fetchAudienceCount(): Promise<number> {
  return (await adminRequest<{ count: number }>("/api/admin/promotions/audience")).count;
}

export async function sendTestPromotion(id: string): Promise<void> {
  await adminRequest(`/api/admin/promotions/${id}/test`, { method: "POST" });
}

export interface SendProgress {
  sent: number;
  failed: number;
  total: number;
  done: boolean;
}

export async function sendNextPromotionBatch(id: string): Promise<SendProgress> {
  return adminRequest<SendProgress>(`/api/admin/promotions/${id}/send`, { method: "POST" });
}

/** Publishes or unpublishes a post. Posts are shown on the storefront and never emailed. */
export async function publishPost(id: string, published: boolean): Promise<Promotion> {
  return (await adminRequest<{ promotion: Promotion }>(`/api/admin/promotions/${id}/publish`, { method: "POST", body: { published } })).promotion;
}
