import "server-only";
import { getAdminDb } from "@/lib/firebase/admin";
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

  // Show each seller's business name on the tracking page. Only names are added,
  // not bank or other private seller details.
  if (order.sellerIds && order.sellerIds.length > 0) {
    const sellerSnaps = await Promise.all(order.sellerIds.map((id) => db.collection("sellers").doc(id).get()));
    order.sellerNames = Object.fromEntries(
      sellerSnaps.map((s) => [s.id, (s.data()?.businessName as string | undefined) ?? "Seller"]),
    );
  }
  return order;
}
