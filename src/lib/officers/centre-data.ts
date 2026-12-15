import "server-only";
import { getAdminDb } from "@/lib/firebase/admin";
import { COLLECTION_CENTERS_COLLECTION } from "@/lib/collection/centers";
import { normaliseDeliveryDays } from "@/lib/collection/schedule";
import { stateName } from "@/lib/constants/nigeria-states";
import type { Order, Seller } from "@/types/store";

/**
 * An order as a collection officer may see it: only this state's sellers' parts,
 * and the buyer's first name only. No phone, email, address, payment references or other sellers.
 */
export type OfficerOrder = Pick<
  Order,
  | "id"
  | "orderCode"
  | "createdAt"
  | "items"
  | "sellerIds"
  | "sellerDeliveries"
  | "handovers"
  | "dispatchedBuckets"
  | "deliveryState"
  | "sameStateDelivery"
  | "paymentMethod"
  | "paymentStatus"
  | "deliveredAt"
  | "completedAt"
> & { customer: { fullName: string } };

export interface OfficerSeller {
  id: string;
  businessName: string;
  state?: string;
  whatsappNumber?: string;
}

export interface OfficerCentreData {
  state: string;
  stateName: string;
  deliveryDays: number[];
  /** Every state's delivery days, for dating buckets. */
  centres: { stateId: string; deliveryDays: number[] }[];
  sellers: OfficerSeller[];
  orders: OfficerOrder[];
}

/** Everything one state's officer needs to run the centre. Filtered on the server by the officer's state. */
export async function getOfficerCentreData(state: string): Promise<OfficerCentreData> {
  const db = getAdminDb();
  if (!db) throw new Error("Firebase is not configured.");

  const [sellerSnap, orderSnap, centresSnap] = await Promise.all([
    db.collection("sellers").where("state", "==", state).get(),
    db.collection("orders").get(),
    db.collection(COLLECTION_CENTERS_COLLECTION).get(),
  ]);
  // Delivery days of every state: buckets for other states are dated by the destination’s days.
  const centres = centresSnap.docs.map((d) => ({
    stateId: d.id,
    deliveryDays: normaliseDeliveryDays(d.data()?.deliveryDays),
  }));

  const sellers: OfficerSeller[] = sellerSnap.docs.map((d) => {
    const s = d.data() as Partial<Seller>;
    return { id: d.id, businessName: s.businessName ?? "Seller", state, whatsappNumber: s.whatsappNumber };
  });
  const inState = new Set(sellers.map((s) => s.id));

  const orders: OfficerOrder[] = [];
  for (const doc of orderSnap.docs) {
    const order = { ...(doc.data() as Omit<Order, "id">), id: doc.id } as Order;
    const ids = (order.sellerIds ?? []).filter((id) => inState.has(id));
    if (ids.length === 0) continue;
    const keep = <T>(record: Record<string, T> | undefined): Record<string, T> | undefined =>
      record
        ? Object.fromEntries(Object.entries(record).filter(([id]) => inState.has(id)))
        : undefined;
    orders.push({
      id: order.id,
      orderCode: order.orderCode,
      createdAt: order.createdAt,
      items: order.items.filter((i) => i.sellerId && inState.has(i.sellerId)),
      sellerIds: ids,
      sellerDeliveries: keep(order.sellerDeliveries),
      handovers: keep(order.handovers),
      dispatchedBuckets: keep(order.dispatchedBuckets),
      deliveryState: order.deliveryState,
      sameStateDelivery: order.sameStateDelivery,
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
      deliveredAt: order.deliveredAt,
      completedAt: order.completedAt,
      customer: { fullName: (order.customer?.fullName ?? "").split(" ")[0] ?? "" },
    });
  }

  return {
    state,
    stateName: stateName(state),
    deliveryDays: centres.find((c) => c.stateId === state)?.deliveryDays ?? [],
    centres,
    sellers,
    orders,
  };
}
