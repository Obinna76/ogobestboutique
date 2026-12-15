"use client";

import { getClientAuth } from "@/lib/firebase/client";
import type { CollectionOfficer, RiderStatus } from "@/types/store";
import type { OfficerApplicationInput, OfficerProfileInput } from "@/lib/officers/schema";
import type { OfficerCentreData } from "@/lib/officers/centre-data";

async function authedFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const user = getClientAuth().currentUser;
  if (!user) throw new Error("Please log in first.");
  const token = await user.getIdToken();
  const response = await fetch(path, {
    ...init,
    headers: {
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...(init.headers ?? {}),
      Authorization: `Bearer ${token}`,
    },
  });
  const data = (await response.json().catch(() => ({}))) as { error?: string } & T;
  if (!response.ok) throw new Error(data.error ?? `Request failed (${response.status}).`);
  return data;
}

export async function fetchMyOfficer(): Promise<CollectionOfficer | null> {
  return (await authedFetch<{ officer: CollectionOfficer | null }>("/api/collection-officers")).officer;
}

export async function submitOfficerApplication(input: OfficerApplicationInput): Promise<CollectionOfficer> {
  return (await authedFetch<{ officer: CollectionOfficer }>("/api/collection-officers", { method: "POST", body: JSON.stringify(input) })).officer;
}

/** The officer's own state centre. The server returns only that state's data. */
export async function fetchOfficerCentre(): Promise<OfficerCentreData> {
  return authedFetch<OfficerCentreData>("/api/officer/centre");
}

export async function confirmOfficerCollected(orderId: string, sellerId: string): Promise<void> {
  await authedFetch(`/api/officer/orders/${encodeURIComponent(orderId)}/collection`, {
    method: "PATCH",
    body: JSON.stringify({ sellerId }),
  });
}

export async function updateMyOfficer(input: OfficerProfileInput): Promise<CollectionOfficer> {
  return (await authedFetch<{ officer: CollectionOfficer }>("/api/collection-officers", { method: "PATCH", body: JSON.stringify(input) })).officer;
}

export async function fetchAdminOfficers(): Promise<CollectionOfficer[]> {
  return (await authedFetch<{ officers: CollectionOfficer[] }>("/api/admin/collection-officers")).officers;
}

export async function setOfficerStatusAdmin(officerId: string, status: Exclude<RiderStatus, "pending">): Promise<void> {
  await authedFetch(`/api/admin/collection-officers/${encodeURIComponent(officerId)}`, { method: "PATCH", body: JSON.stringify({ status }) });
}

/** Admin: permanently delete a collection officer record and their officer access. */
export async function deleteOfficerAdmin(officerId: string): Promise<void> {
  await authedFetch(`/api/admin/collection-officers/${encodeURIComponent(officerId)}`, { method: "DELETE" });
}
