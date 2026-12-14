import "server-only";
import { getAdminDb } from "@/lib/firebase/admin";
import { COLLECTION_CENTERS_COLLECTION } from "@/lib/collection/centers";
import { bucketKeyFor, isWaitingForBucket, normaliseDeliveryDays, outForDeliveryAt } from "@/lib/collection/schedule";
import { stateName } from "@/lib/constants/nigeria-states";
import { applyStage } from "@/lib/tracking/apply-stage";
import type { CarrierInfo, Handover, Order } from "@/types/store";

export class HandoverError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

function requireDb() {
  const db = getAdminDb();
  if (!db) throw new HandoverError("Firebase is not configured.", 503);
  return db;
}

export interface HandInput {
  originStateId: string;
  destState: string;
  bucketDate: string;
  company: string;
  riderId: string;
  waybillNumber?: string;
}

/**
 * The collection centre hands one bucket to a rider. Each package records the rider, company and
 * waybill. Nothing is in transit until the rider presses Picked up.
 */
export async function handBucketToRider(input: HandInput): Promise<number> {
  const db = requireDb();
  const company = input.company.trim();
  if (!company) throw new HandoverError("Enter the transport company.", 400);

  const riderSnap = await db.collection("riders").doc(input.riderId).get();
  if (!riderSnap.exists) throw new HandoverError("Rider not found.", 404);
  const rider = riderSnap.data() as { name: string; phone: string; status?: string };
  if (rider.status && rider.status !== "approved") throw new HandoverError("This rider is not approved yet.", 409);

  const centre = await db.collection(COLLECTION_CENTERS_COLLECTION).doc(input.destState).get();
  const days = normaliseDeliveryDays(centre.data()?.deliveryDays);
  if (days.length === 0) throw new HandoverError("Set the destination state's delivery days first.", 409);

  const centreSellers = new Set(
    (await db.collection("sellers").where("state", "==", input.originStateId).get()).docs.map((d) => d.id),
  );
  const orders = await db.collection("orders").where("deliveryState", "==", input.destState).get();
  const now = new Date();
  const waybill = input.waybillNumber?.trim() || undefined;

  let handed = 0;
  for (const doc of orders.docs) {
    const ref = doc.ref;
    handed += await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) return 0;
      const order = { ...(snap.data() as Omit<Order, "id">), id: snap.id } as Order;
      const sellerIds = (order.sellerIds ?? []).filter(
        (id) =>
          centreSellers.has(id) &&
          isWaitingForBucket(order, id) &&
          !order.handovers?.[id] &&
          bucketKeyFor(order, id, days, now) === input.bucketDate,
      );
      if (sellerIds.length === 0) return 0;

      const handovers: Record<string, Handover> = { ...order.handovers };
      for (const id of sellerIds) {
        handovers[id] = {
          bucketDate: input.bucketDate,
          destinationState: input.destState,
          company,
          riderId: input.riderId,
          riderName: rider.name,
          riderPhone: rider.phone,
          ...(waybill ? { waybillNumber: waybill } : {}),
          handedAt: now.toISOString(),
        };
      }
      tx.update(ref, { handovers, updatedAt: now.toISOString() });
      return sellerIds.length;
    });
  }
  return handed;
}

/** The rider picks up every package handed to them for one bucket. Packages become In transit for buyers. */
export async function pickUpBucket(riderId: string, destState: string, bucketDate: string): Promise<number> {
  const db = requireDb();
  const orders = await db.collection("orders").where("deliveryState", "==", destState).get();
  const timestamp = new Date().toISOString();

  let picked = 0;
  for (const doc of orders.docs) {
    const ref = doc.ref;
    picked += await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) return 0;
      const order = { ...(snap.data() as Omit<Order, "id">), id: snap.id } as Order;
      const mine = (order.sellerIds ?? []).filter((id) => {
        const h = order.handovers?.[id];
        return h?.riderId === riderId && h.bucketDate === bucketDate && !order.dispatchedBuckets?.[id];
      });
      if (mine.length === 0) return 0;

      const dispatchedBuckets = { ...order.dispatchedBuckets };
      for (const id of mine) dispatchedBuckets[id] = bucketDate;
      const first = order.handovers![mine[0]];
      const carrier: CarrierInfo = {
        riderName: first.riderName,
        riderPhone: first.riderPhone,
        courierName: first.company,
        ...(first.waybillNumber ? { waybillNumber: first.waybillNumber } : {}),
      };

      let next: Order = { ...order, dispatchedBuckets, carrierInfo: carrier };
      next = applyStage(next, "packed", "Packed at OgoBest Boutique", timestamp);
      next = applyStage(next, "dispatched", "Dispatched from the boutique", timestamp);
      next = applyStage(next, "in_transit", `In transit to ${stateName(destState)}`, timestamp);

      tx.update(ref, {
        dispatchedBuckets,
        carrierInfo: carrier,
        trackingStatus: next.trackingStatus,
        currentLocation: next.currentLocation,
        trackingHistory: next.trackingHistory,
        updatedAt: timestamp,
      });
      return mine.length;
    });
  }
  return picked;
}

/** Throws unless this rider holds the handover for this seller's package. */
export async function assertRiderOwnsPackage(orderId: string, sellerId: string, riderId: string): Promise<Order> {
  const db = requireDb();
  const snap = await db.collection("orders").doc(orderId).get();
  if (!snap.exists) throw new HandoverError("Order not found.", 404);
  const order = { ...(snap.data() as Omit<Order, "id">), id: snap.id } as Order;
  if (order.handovers?.[sellerId]?.riderId !== riderId) {
    throw new HandoverError("This package is not assigned to you.", 403);
  }
  return order;
}

export interface RiderPackage {
  orderId: string;
  orderCode: string;
  sellerId: string;
  sellerName: string;
  items: string[];
  buyerName: string;
  buyerPhone: string;
  buyerState: string;
  address: string;
  /** The buyer’s note for the rider, shown separately from the address. */
  note: string;
  destState: string;
  bucketDate: string;
  status: "handed" | "transit" | "out" | "delivered";
}

/** Every package handed to this rider, with buyer details. Rider-only; the client cannot read orders. */
export async function packagesForRider(riderId: string): Promise<RiderPackage[]> {
  const db = requireDb();
  const [orders, sellers] = await Promise.all([db.collection("orders").get(), db.collection("sellers").get()]);
  const names = new Map(sellers.docs.map((d) => [d.id, (d.data().businessName as string | undefined) ?? "Seller"]));

  const list: RiderPackage[] = [];
  for (const doc of orders.docs) {
    const order = { ...(doc.data() as Omit<Order, "id">), id: doc.id } as Order;
    for (const sellerId of order.sellerIds ?? []) {
      const h = order.handovers?.[sellerId];
      if (!h || h.riderId !== riderId) continue;
      const delivered = order.trackingStatus === "delivered" || !!order.completedAt;
      const status: RiderPackage["status"] = delivered
        ? "delivered"
        : outForDeliveryAt(order, sellerId)
          ? "out"
          : order.dispatchedBuckets?.[sellerId]
            ? "transit"
            : "handed";
      list.push({
        orderId: order.id,
        orderCode: order.orderCode,
        sellerId,
        sellerName: names.get(sellerId) ?? "Seller",
        items: order.items
          .filter((i) => i.sellerId === sellerId)
          .map((i) => `${i.quantity} × ${i.name}`),
        buyerName: order.customer.fullName,
        buyerPhone: order.customer.phone,
        buyerState: stateName(order.deliveryState),
        address: order.deliveryAddress ?? "",
        note: order.deliveryNote ?? "",
        destState: h.destinationState,
        bucketDate: h.bucketDate,
        status,
      });
    }
  }
  return list;
}
