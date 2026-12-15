"use client";

import { getClientAuth } from "@/lib/firebase/client";
import type { Rider, RiderStatus } from "@/types/store";
import type { RiderApplicationInput, RiderProfileInput } from "@/lib/riders/schema";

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

export async function fetchMyRider(): Promise<Rider | null> {
  return (await authedFetch<{ rider: Rider | null }>("/api/riders")).rider;
}

export async function submitRiderApplication(input: RiderApplicationInput): Promise<Rider> {
  return (await authedFetch<{ rider: Rider }>("/api/riders", { method: "POST", body: JSON.stringify(input) })).rider;
}

export async function updateMyRider(input: RiderProfileInput): Promise<Rider> {
  return (await authedFetch<{ rider: Rider }>("/api/riders", { method: "PATCH", body: JSON.stringify(input) })).rider;
}

export async function fetchAdminRiders(): Promise<Rider[]> {
  return (await authedFetch<{ riders: Rider[] }>("/api/admin/riders")).riders;
}

export async function setRiderStatusAdmin(riderId: string, status: Exclude<RiderStatus, "pending">): Promise<void> {
  await authedFetch(`/api/admin/riders/${encodeURIComponent(riderId)}`, { method: "PATCH", body: JSON.stringify({ status }) });
}

/** Admin: permanently delete a rider record and their rider access. */
export async function deleteRiderAdmin(riderId: string): Promise<void> {
  await authedFetch(`/api/admin/riders/${encodeURIComponent(riderId)}`, { method: "DELETE" });
}
