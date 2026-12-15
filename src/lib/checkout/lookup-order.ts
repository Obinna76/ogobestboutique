import "server-only";
import type { Firestore } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";
import { stateName } from "@/lib/constants/nigeria-states";
import type { Order } from "@/types/store";

/** Last 10 digits, so "0803…", "+234803…" and "234803…" all match. */
function normalizePhone(phone: string): string {
  return phone.replace(/\D/g, "").slice(-10);
}

/**
 * Returns the order only when both the order code and the checkout phone number
 * match. Customers can't browse orders by ID without knowing the phone number.
 */
export async function findOrderByCodeAndPhone(
  orderCode: string,
  phone: string,
): Promise<Order | null> {
  const db = getAdminDb();
  if (!db) return null;

  const code = orderCode.trim().toLowerCase();
  const cleanPhone = normalizePhone(phone);
  if (!code || cleanPhone.length < 7) return null;

  const snap = await db.collection("orders").doc(code).get();
  if (!snap.exists) return null;

  const order = { ...(snap.data() as Omit<Order, "id">), id: snap.id } as Order;
  if (normalizePhone(order.customer.phone) !== cleanPhone) return null;

  return withSellerNames(db, order);
}

/**
 * Adds each seller's business name and state. Only those two are added, never the street address,
 * bank or other private seller details.
 */
async function withSellerNames(db: Firestore, order: Order): Promise<Order> {
  if (order.sellerIds && order.sellerIds.length > 0) {
    const sellerSnaps = await Promise.all(order.sellerIds.map((id) => db.collection("sellers").doc(id).get()));
    order.sellerNames = Object.fromEntries(
      sellerSnaps.map((s) => [s.id, (s.data()?.businessName as string | undefined) ?? "Seller"]),
    );
    order.sellerLocations = Object.fromEntries(
      sellerSnaps.map((s) => [s.id, stateName((s.data()?.state as string | undefined) ?? "")]),
    );
  }
  return order;
}

/** All orders placed while signed in as this user, newest first. */
export async function listOrdersForUser(uid: string): Promise<Order[]> {
  const db = getAdminDb();
  if (!db) return [];

  const snap = await db.collection("orders").where("userId", "==", uid).get();
  const orders = snap.docs.map((doc) => ({ ...(doc.data() as Omit<Order, "id">), id: doc.id }) as Order);
  return orders.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** One order, only if it belongs to this user. */
export async function findOrderForUser(orderId: string, uid: string): Promise<Order | null> {
  const db = getAdminDb();
  if (!db) return null;

  const snap = await db.collection("orders").doc(orderId.trim().toLowerCase()).get();
  if (!snap.exists) return null;

  const order = { ...(snap.data() as Omit<Order, "id">), id: snap.id } as Order;
  if (order.userId !== uid) return null;
  return withSellerNames(db, order);
}

/** Buyer-facing copy of an order: the internal rider handover record is removed. */
export function withoutHandovers(order: Order): Omit<Order, "handovers"> {
  const copy: Partial<Order> = { ...order };
  delete copy.handovers;
  // Seller packing notes are for the collection centre and admin only.
  if (order.sellerDeliveries) {
    copy.sellerDeliveries = Object.fromEntries(
      Object.entries(order.sellerDeliveries).map(([id, d]) => [
        id,
        { ...d, history: d.history.map((e) => ({ ...e, note: undefined })) },
      ]),
    );
  }
  return copy as Omit<Order, "handovers">;
}
