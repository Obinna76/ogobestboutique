import "server-only";
import { getAdminDb } from "@/lib/firebase/admin";
import { notifyOnce } from "@/lib/notifications/notify";
import { orderPaidToCustomer, orderPaidToSeller, payoutFailed, payoutSent, type OrderEmailLine } from "@/lib/notifications/templates";
import type { Order } from "@/types/store";

function linesFor(order: Order, sellerId?: string): OrderEmailLine[] {
  return order.items
    .filter((item) => (sellerId ? item.sellerId === sellerId : true))
    .map((item) => ({ name: item.name, quantity: item.quantity, lineKobo: item.unitPriceKobo * item.quantity }));
}

/** Customer and every seller in a paid order. Each email is sent once, however many times this runs. */
export async function notifyOrderPaid(order: Order): Promise<void> {
  const db = getAdminDb();
  if (!db) return;

  const customerEmail = order.customer.email?.trim();
  if (customerEmail) {
    await notifyOnce(`order_paid__${order.id}__customer`, () =>
      orderPaidToCustomer({ to: customerEmail, orderCode: order.orderCode, totalKobo: order.totalKobo, lines: linesFor(order) }),
    );
  }

  const sellerIds = order.sellerIds ?? [];
  await Promise.all(
    sellerIds.map(async (sellerId) => {
      const snap = await db.collection("sellers").doc(sellerId).get();
      const seller = snap.data() as { email?: string; businessName?: string } | undefined;
      if (!seller?.email) return;
      await notifyOnce(`order_paid__${order.id}__seller__${sellerId}`, () =>
        orderPaidToSeller({
          to: seller.email as string,
          businessName: seller.businessName || "there",
          orderCode: order.orderCode,
          lines: linesFor(order, sellerId),
        }),
      );
    }),
  );
}

/** Tells the payee when a payout is paid or fails. Called after the payout status is saved. */
export async function notifyPayout(payoutId: string, status: "paid" | "failed"): Promise<void> {
  const db = getAdminDb();
  if (!db) return;
  const payoutSnap = await db.collection("payouts").doc(payoutId).get();
  const payout = payoutSnap.data() as
    | { type: "seller" | "rider"; payeeId: string; amountKobo: number; orderCode: string }
    | undefined;
  if (!payout) return;

  const payeeSnap = await db.collection(payout.type === "seller" ? "sellers" : "riders").doc(payout.payeeId).get();
  const payee = payeeSnap.data() as { email?: string; name?: string; businessName?: string } | undefined;
  if (!payee?.email) return;

  const name = payee.businessName || payee.name || "there";
  const input = { to: payee.email, name, amountKobo: payout.amountKobo, orderCode: payout.orderCode };
  await notifyOnce(`payout__${payoutId}__${status}`, () => (status === "paid" ? payoutSent(input) : payoutFailed(input)));
}
