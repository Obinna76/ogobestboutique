import { getClientAuth } from "@/lib/firebase/client";

export type RiderStatus = "available" | "to_pickup" | "transit" | "out" | "delivered";

export interface RiderPackage {
  orderId: string;
  orderCode: string;
  sellerId: string;
  sellerName: string;
  /** "handover": interstate bucket from the bus company. "shop": single same-state pickup from the seller's shop. */
  kind: "handover" | "shop";
  items: string[];
  buyerName: string;
  buyerPhone: string;
  buyerState: string;
  address: string;
  note: string;
  shopName?: string;
  shopAddress?: string;
  destState?: string;
  bucketDate?: string;
  company?: string;
  status: RiderStatus;
}

/** A group of interstate packages that left the collection centre together on the same bus company and date. */
export interface RiderBucket {
  key: string;
  company: string;
  bucketDate: string;
  destState: string;
  packages: RiderPackage[];
}

/** Buckets are identified by company, date and destination, so one bucket has one key. */
export function bucketKeyOf(pkg: Pick<RiderPackage, "company" | "bucketDate" | "destState">): string {
  return [pkg.company ?? "", pkg.bucketDate ?? "", pkg.destState ?? ""].join("|");
}

/** Groups interstate packages into buckets. Single shop pickups are not buckets and are ignored. */
export function groupBuckets(list: RiderPackage[]): RiderBucket[] {
  const map = new Map<string, RiderBucket>();
  for (const pkg of list) {
    if (pkg.kind !== "handover") continue;
    const key = bucketKeyOf(pkg);
    const bucket = map.get(key) ?? {
      key,
      company: pkg.company ?? "Bus company",
      bucketDate: pkg.bucketDate ?? "",
      destState: pkg.destState ?? "",
      packages: [],
    };
    bucket.packages.push(pkg);
    map.set(key, bucket);
  }
  return [...map.values()];
}

export function statusLabel(pkg: Pick<RiderPackage, "status">): string {
  switch (pkg.status) {
    case "available":
      return "Waiting to be accepted";
    case "to_pickup":
      return "Waiting to collect";
    case "transit":
      return "On the way";
    case "out":
      return "Out for delivery";
    case "delivered":
      return "Delivered";
  }
}

/** Where the package is right now, in words. */
export function currentPosition(pkg: RiderPackage): string {
  switch (pkg.status) {
    case "available":
      return pkg.kind === "handover" ? `Waiting at ${pkg.company ?? "the bus company"}` : `Waiting at ${pkg.shopName ?? "the shop"}`;
    case "to_pickup":
      return `Going to ${pkg.shopName ?? "the shop"}`;
    case "transit":
      return "With you, on the way";
    case "out":
      return "Out for delivery";
    case "delivered":
      return "Delivered to the buyer";
  }
}

/** True while a rider is actively moving the package (drives the pulsing indicator). */
export function isActive(pkg: Pick<RiderPackage, "status">): boolean {
  return pkg.status === "out" || pkg.status === "transit";
}

export function deliveryHref(pkg: Pick<RiderPackage, "orderId" | "sellerId">): string {
  return `/business/rider/delivery/${encodeURIComponent(pkg.orderId)}/${encodeURIComponent(pkg.sellerId)}`;
}

export function bucketHref(key: string): string {
  return `/business/rider/bucket/${encodeURIComponent(key)}`;
}

export async function riderFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const user = getClientAuth().currentUser;
  if (!user) throw new Error("Please sign in again.");
  const token = await user.getIdToken();
  const response = await fetch(path, {
    ...init,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, ...(init?.headers ?? {}) },
  });
  const data = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) throw new Error(data.error ?? "Request failed.");
  return data;
}
