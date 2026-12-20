import "server-only";
import { getAdminDb } from "@/lib/firebase/admin";
import { stateName } from "@/lib/constants/nigeria-states";
import { notifyOnce } from "@/lib/notifications/notify";
import {
  adminNewApplication,
  applicationDecision,
  applicationReceived,
  orderPaidToCustomer,
  orderPaidToSeller,
  orderStageToCustomer,
  refundOwed,
  welcomeCustomer,
  payoutFailed,
  payoutSent,
  riderApproved,
  type ApplicantRole,
  type OrderEmailLine,
} from "@/lib/notifications/templates";
import type { Order, Rider } from "@/types/store";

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

/** Notifies a rider once when an admin approves their application. */
export async function notifyRiderApproved(rider: Pick<Rider, "id" | "email" | "name">): Promise<void> {
  const email = rider.email.trim();
  if (!email) return;
  await notifyOnce(`rider_approved__${rider.id}`, () =>
    riderApproved({ to: email, name: rider.name }),
  );
}

/** Tells a seller, officer or rider once when an admin approves or rejects their application. */
export async function notifyApplicationDecision(
  role: ApplicantRole,
  applicant: { id: string; email: string; name?: string; businessName?: string },
  approved: boolean,
): Promise<void> {
  const email = applicant.email.trim();
  if (!email) return;
  const name = applicant.businessName || applicant.name || "";
  await notifyOnce(`application__${role}__${applicant.id}__${approved ? "approved" : "rejected"}`, () =>
    applicationDecision({ to: email, name, role, approved }),
  );
}

/** Emails the admin inbox when someone applies. Skipped when ADMIN_NOTIFY_EMAIL is not set. */
export async function notifyAdminNewApplication(
  role: ApplicantRole,
  applicant: { id: string; email: string; name?: string; businessName?: string },
): Promise<void> {
  const adminEmail = process.env.ADMIN_NOTIFY_EMAIL?.trim();
  if (!adminEmail) return;
  await notifyOnce(`admin_new_application__${role}__${applicant.id}`, () =>
    adminNewApplication({
      to: adminEmail,
      role,
      applicantName: applicant.businessName || applicant.name || "",
      email: applicant.email,
    }),
  );
}

/** Tells the buyer when their order is out for delivery or delivered. One email per order per stage. */
export async function notifyOrderStage(orderId: string, stage: "out_for_delivery" | "delivered"): Promise<void> {
  const db = getAdminDb();
  if (!db) return;
  const snap = await db.collection("orders").doc(orderId).get();
  if (!snap.exists) return;
  const order = { ...(snap.data() as Omit<Order, "id">), id: snap.id } as Order;
  const email = order.customer.email?.trim();
  if (!email) return;
  await notifyOnce(`order_stage__${orderId}__${stage}`, () =>
    orderStageToCustomer({ to: email, orderCode: order.orderCode, stage, totalKobo: order.totalKobo }),
  );
}

/** Sends the welcome email with the details the customer saved. Reads the profile from the server, never from the request. */
export async function notifyCustomerWelcome(uid: string, fallbackEmail: string): Promise<void> {
  const db = getAdminDb();
  if (!db) return;
  const snap = await db.collection("users").doc(uid).get();
  const profile = (snap.data() ?? {}) as Partial<{
    name: string;
    email: string;
    phone: string;
    whatsapp: string;
    state: string;
    address: string;
    nearestBusStop: string;
  }>;
  const email = (profile.email || fallbackEmail).trim();
  if (!email) return;
  await notifyOnce(`welcome__${uid}`, () =>
    welcomeCustomer({
      to: email,
      name: profile.name ?? "",
      email,
      phone: profile.phone ?? "",
      whatsapp: profile.whatsapp ?? "",
      state: stateName(profile.state),
      address: profile.address ?? "",
      nearestBusStop: profile.nearestBusStop ?? "",
    }),
  );
}

/** Confirms to a seller, rider or officer that their application is under review. Sent once per applicant. */
export async function notifyApplicationReceived(
  role: ApplicantRole,
  applicant: { id: string; email: string; name?: string; businessName?: string },
): Promise<void> {
  const email = applicant.email.trim();
  if (!email) return;
  const name = applicant.businessName || applicant.name || "";
  await notifyOnce(`application_received__${role}__${applicant.id}`, () =>
    applicationReceived({ to: email, name, role }),
  );
}

/**
 * Emails the customer for each refund created in the last 24 hours that is still waiting for bank details.
 * Keyed on the refund ID, so each refund is emailed once even if the cron runs again.
 */
export async function notifyRefundsOwed(orderId: string, now: Date = new Date()): Promise<void> {
  const db = getAdminDb();
  if (!db) return;
  const snap = await db.collection("orders").doc(orderId).get();
  if (!snap.exists) return;
  const order = { ...(snap.data() as Omit<Order, "id">), id: snap.id } as Order;
  const email = order.customer.email?.trim();
  if (!email) return;
  const cutoff = now.getTime() - 24 * 60 * 60 * 1000;
  const fresh = (order.refunds ?? []).filter(
    (r) => r.status === "awaiting_bank_details" && Date.parse(r.createdAt) >= cutoff,
  );
  for (const refund of fresh) {
    await notifyOnce(`refund_owed__${refund.id}`, () =>
      refundOwed({ to: email, name: order.customer.fullName, orderCode: order.orderCode, amountKobo: refund.amountKobo }),
    );
  }
}
