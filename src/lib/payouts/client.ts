import { getClientAuth } from "@/lib/firebase/client";
import type { Payout } from "@/lib/payouts/types";

async function payoutFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const user = getClientAuth().currentUser;
  if (!user) throw new Error("Please log in first.");
  const token = await user.getIdToken();
  const response = await fetch(path, {
    ...init,
    headers: { ...(init.headers ?? {}), Authorization: `Bearer ${token}` },
  });
  const data = (await response.json().catch(() => ({}))) as { error?: string } & T;
  if (!response.ok) throw new Error(data.error ?? `Request failed (${response.status}).`);
  return data;
}

export async function fetchMyPayouts(): Promise<Payout[]> {
  return (await payoutFetch<{ payouts: Payout[] }>("/api/payouts/mine")).payouts;
}

export async function fetchAdminPayouts(): Promise<Payout[]> {
  return (await payoutFetch<{ payouts: Payout[] }>("/api/admin/payouts")).payouts;
}

export async function retryAdminPayout(payoutId: string): Promise<void> {
  await payoutFetch(`/api/admin/payouts/${encodeURIComponent(payoutId)}/retry`, { method: "POST" });
}
