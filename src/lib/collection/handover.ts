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
  waybillNumber?: string;
}

/**
 * The collection centre hands a bucket to the bus company bound for the destination state.
 * Packages become In transit for buyers. Any approved rider in that state can then accept them.
 */
export async function handBucketToRider(input: HandInput): Promise<number> {
  const db = requireDb();
  const company = input.company.trim();
  if (!company) throw new HandoverError("Enter the transport company.", 400);

  const centre = await db.collection(COLLECTION_CENTERS_COLLECTION).doc(input.destState).get();
  const days = normaliseDeliveryDays(centre.data()?.deliveryDays);
  if (days.length === 0) throw new HandoverError("Set the destination state’s delivery days first.", 409);

  const centreSellers = new Set(
    (await db.collection("sellers").where("state", "==", input.originStateId).get()).docs.map((d) => d.id),
  );
  const orders = await db.collection("orders").where("deliveryState", "==", input.destState).get();
  const now = new Date();
  const timestamp = now.toISOString();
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
      const dispatchedBuckets = { ...order.dispatchedBuckets };
      for (const id of sellerIds) {
        handovers[id] = {
          bucketDate: input.bucketDate,
          destinationState: input.destState,
          company,
          ...(waybill ? { waybillNumber: waybill } : {}),
          handedAt: timestamp,
        };
        dispatchedBuckets[id] = input.bucketDate;
      }

      const carrier: CarrierInfo = { courierName: company, ...(waybill ? { waybillNumber: waybill } : {}) };
      let next: Order = { ...order, dispatchedBuckets, carrierInfo: carrier };
      next = applyStage(next, "packed", "Packed at OgoBest Boutique", timestamp);
      next = applyStage(next, "dispatched", "Dispatched from the boutique", timestamp);
      next = applyStage(next, "in_transit", `In transit to ${stateName(input.destState)}`, timestamp);

      tx.update(ref, {
        handovers,
        dispatchedBuckets,
        carrierInfo: carrier,
        trackingStatus: next.trackingStatus,
        currentLocation: next.currentLocation,
        trackingHistory: next.trackingHistory,
        updatedAt: timestamp,
      });
      return sellerIds.length;
    });
  }
  return handed;
}

/**
 * A rider in the destination state accepts one package. Only the first acceptance counts.
 */
export async function acceptPackage(riderId: string, orderId: string, sellerId: string): Promise<void> {
  const db = requireDb();
  const riderSnap = await db.collection("riders").doc(riderId).get();
  if (!riderSnap.exists) throw new HandoverError("Rider not found.", 404);
  const rider = riderSnap.data() as { name: string; phone?: string; whatsappNumber?: string; state?: string };

  const ref = db.collection("orders").doc(orderId);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new HandoverError("Order not found.", 404);
    const order = { ...(snap.data() as Omit<Order, "id">), id: snap.id } as Order;
    const handover = order.handovers?.[sellerId];
    if (!handover || !order.dispatchedBuckets?.[sellerId]) {
      throw new HandoverError("This package is not ready for a rider.", 409);
    }
    if (rider.state !== order.deliveryState) {
      throw new HandoverError("This package is for another state.", 403);
    }
    if (handover.riderId) {
      throw new HandoverError(handover.riderId === riderId ? "You already accepted this package." : "Another rider already accepted this package.", 409);
    }
    const now = new Date().toISOString();
    const phone = rider.whatsappNumber ?? rider.phone ?? "";
    const handovers = {
      ...order.handovers,
      [sellerId]: { ...handover, riderId, riderName: rider.name, riderPhone: phone, acceptedAt: now },
    };
    const carrierInfo: CarrierInfo = { ...order.carrierInfo, riderName: rider.name, riderPhone: phone };
    tx.update(ref, { handovers, carrierInfo, updatedAt: now });
  });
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
  company: string;
  status: "available" | "transit" | "out" | "delivered";
}

/** Every package handed to this rider, with buyer details. Rider-only; the client cannot read orders. */
export async function packagesForRider(riderId: string): Promise<RiderPackage[]> {
  const db = requireDb();
  const riderSnap = await db.collection("riders").doc(riderId).get();
  const riderState = (riderSnap.data() as { state?: string } | undefined)?.state;
  const [orders, sellers] = await Promise.all([db.collection("orders").get(), db.collection("sellers").get()]);
  const names = new Map(sellers.docs.map((d) => [d.id, (d.data().businessName as string | undefined) ?? "Seller"]));

  const list: RiderPackage[] = [];
  for (const doc of orders.docs) {
    const order = { ...(doc.data() as Omit<Order, "id">), id: doc.id } as Order;
    for (const sellerId of order.sellerIds ?? []) {
      const h = order.handovers?.[sellerId];
      if (!h || !order.dispatchedBuckets?.[sellerId]) continue;
      const delivered = order.trackingStatus === "delivered" || !!order.completedAt;
      const mine = h.riderId === riderId;
      // Unaccepted packages are offered to every approved rider in the buyer’s state.
      if (!mine && (h.riderId || order.deliveryState !== riderState)) continue;
      const status: RiderPackage["status"] = delivered
        ? "delivered"
        : !mine
          ? "available"
          : outForDeliveryAt(order, sellerId)
            ? "out"
            : "transit";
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
        company: h.company,
        status,
      });
    }
  }
  return list;
}
