import "server-only";
import { createHash } from "node:crypto";
import { getAdminDb } from "@/lib/firebase/admin";
import { notifyPayout } from "@/lib/notifications/events";
import { initiateTransfer, verifyTransfer } from "@/lib/paystack/client";
import { sellerPayoutKobo, splitDeliveryFee } from "@/lib/payouts/fees";
import {
  BANK_CHANGE_HOLD_MS,
  MAX_AUTO_PAYOUT_KOBO,
  RETRYABLE_STATUSES,
  type Payout,
  type PayoutStatus,
  type PayoutType,
} from "@/lib/payouts/types";
import type { Order, PayoutBankAccount, SellerSettlement } from "@/types/store";

const ALREADY_EXISTS = 6;
/** A processing payout with no news from Paystack for this long is checked directly. */
const STALE_PROCESSING_MS = 60 * 60 * 1000;

function requireDb() {
  const db = getAdminDb();
  if (!db) throw new Error("Firebase is not configured.");
  return db;
}

/** Deterministic reference: the same payout always maps to the same Paystack reference. */
function referenceFor(payoutId: string): string {
  return `ogo_${createHash("sha256").update(payoutId).digest("hex").slice(0, 40)}`;
}

function payoutId(orderId: string, type: PayoutType, payeeId: string): string {
  return `${orderId}__${type}__${payeeId}`;
}

interface RiderShare {
  riderId: string;
  riderName: string;
  acceptedAt: string;
}

/** Riders who took part in an order, earliest acceptance first. One entry per rider. */
function ridersForOrder(order: Order): RiderShare[] {
  const byRider = new Map<string, RiderShare>();
  const add = (riderId: string | undefined, riderName: string | undefined, acceptedAt: string | undefined) => {
    if (!riderId || !acceptedAt) return;
    const existing = byRider.get(riderId);
    if (!existing || acceptedAt < existing.acceptedAt) {
      byRider.set(riderId, { riderId, riderName: riderName ?? "Rider", acceptedAt });
    }
  };
  for (const handover of Object.values(order.handovers ?? {})) {
    add(handover.riderId, handover.riderName, handover.acceptedAt);
  }
  for (const pickup of Object.values(order.shopPickups ?? {})) {
    add(pickup.riderId, pickup.riderName, pickup.acceptedAt);
  }
  return [...byRider.values()].sort((a, b) => a.acceptedAt.localeCompare(b.acceptedAt));
}

/**
 * Creates one payout per seller and per rider for a completed order. Each payout has a fixed ID,
 * so running this again creates nothing new. Returns the IDs that were created this time.
 */
export async function createOrderPayouts(orderId: string): Promise<string[]> {
  const db = requireDb();
  const orderSnap = await db.collection("orders").doc(orderId).get();
  if (!orderSnap.exists) throw new Error("Order not found.");
  const order = { ...(orderSnap.data() as Omit<Order, "id">), id: orderSnap.id } as Order;
  if (!order.completedAt || !order.sellerSettlements) throw new Error("Order is not completed.");

  const now = new Date().toISOString();
  const drafts: Array<Omit<Payout, "id">> = [];
  const sellerIds = order.sellerIds ?? [];
  const sellerSnaps = await Promise.all(sellerIds.map((sellerId) => db.collection("sellers").doc(sellerId).get()));
  const sellerNames = new Map(
    sellerSnaps.map((snap) => [snap.id, (snap.data()?.businessName as string | undefined) ?? "Seller"]),
  );

  for (const sellerId of sellerIds) {
    const settlement: SellerSettlement | undefined = order.sellerSettlements[sellerId];
    if (!settlement) continue;
    const { amountKobo, feeKobo } = sellerPayoutKobo(settlement.netKobo);
    if (amountKobo <= 0) continue;
    drafts.push({
      type: "seller",
      payeeId: sellerId,
      payeeName: sellerNames.get(sellerId) ?? "Seller",
      orderId,
      orderCode: order.orderCode,
      amountKobo,
      feeKobo,
      status: "queued",
      reference: "",
      attempts: 0,
      reason: null,
      adminReleased: false,
      createdAt: now,
      updatedAt: now,
    });
  }

  const riders = ridersForOrder(order);
  const shares = splitDeliveryFee(order.deliveryFeeKobo ?? 0, riders.length);
  riders.forEach((rider, index) => {
    const amountKobo = shares[index] ?? 0;
    if (amountKobo <= 0) return;
    drafts.push({
      type: "rider",
      payeeId: rider.riderId,
      payeeName: rider.riderName,
      orderId,
      orderCode: order.orderCode,
      amountKobo,
      // The store covers the Paystack fee on rider payouts, so the rider receives the full share.
      feeKobo: 0,
      status: "queued",
      reference: "",
      attempts: 0,
      reason: null,
      adminReleased: false,
      createdAt: now,
      updatedAt: now,
    });
  });

  const created: string[] = [];
  for (const draft of drafts) {
    const id = payoutId(orderId, draft.type, draft.payeeId);
    const ref = db.collection("payouts").doc(id);
    try {
      await ref.create({ ...draft, reference: referenceFor(id) });
      created.push(id);
    } catch (error) {
      if ((error as { code?: number }).code !== ALREADY_EXISTS) throw error;
    }
  }
  return created;
}

/** Keeps the seller's settlement on the order in step with the payout. */
async function mirrorSettlement(payout: Payout, status: PayoutStatus) {
  if (payout.type !== "seller") return;
  const map: Partial<Record<PayoutStatus, SellerSettlement["status"]>> = {
    processing: "processing",
    paid: "paid",
    failed: "failed",
  };
  const settlementStatus = map[status];
  if (!settlementStatus) return;
  try {
    await requireDb()
      .collection("orders")
      .doc(payout.orderId)
      .update({ [`sellerSettlements.${payout.payeeId}.status`]: settlementStatus });
  } catch (error) {
    console.error("[payout-settlement-mirror]", payout.id, error);
  }
}

async function setStatus(
  id: string,
  status: PayoutStatus,
  reason: string | null,
  extra: Record<string, unknown> = {},
): Promise<void> {
  const db = requireDb();
  const now = new Date().toISOString();
  await db.collection("payouts").doc(id).update({ status, reason, updatedAt: now, ...extra });
  const snap = await db.collection("payouts").doc(id).get();
  if (snap.exists) await mirrorSettlement(snap.data() as Payout, status);
}

/** Maps Paystack's transfer status onto a payout. Only "success" counts as paid. */
async function applyPaystackStatus(id: string, paystackStatus: string): Promise<PayoutStatus> {
  if (paystackStatus === "success") {
    await setStatus(id, "paid", null, { paidAt: new Date().toISOString() });
    await notifyPayout(id, "paid").catch(() => undefined);
    return "paid";
  }
  if (paystackStatus === "failed" || paystackStatus === "reversed") {
    await setStatus(id, "failed", `Paystack reported ${paystackStatus}.`);
    await notifyPayout(id, "failed").catch(() => undefined);
    return "failed";
  }
  if (paystackStatus === "otp") {
    await setStatus(
      id,
      "failed",
      "Paystack asked for an OTP. Turn off transfer OTP in the Paystack dashboard, then retry.",
    );
    return "failed";
  }
  // pending, processing, queued, received: wait for the webhook or the cron check.
  await requireDb().collection("payouts").doc(id).update({ updatedAt: new Date().toISOString() });
  return "processing";
}

type Claim =
  | { action: "stop"; status: PayoutStatus }
  | { action: "send"; payout: Payout; recipientCode: string };

/**
 * Sends one payout to its payee. Safe to call again: a payout that is already paid or
 * processing is left alone. Returns the status after this run.
 */
export async function processPayout(id: string): Promise<PayoutStatus> {
  const db = requireDb();
  const ref = db.collection("payouts").doc(id);
  const now = Date.now();

  const claim: Claim = await db.runTransaction(async (tx): Promise<Claim> => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new Error("Payout not found.");
    const payout = { ...(snap.data() as Omit<Payout, "id">), id: snap.id } as Payout;

    if (payout.status === "paid" || payout.status === "processing") {
      return { action: "stop", status: payout.status };
    }

    if (payout.amountKobo >= MAX_AUTO_PAYOUT_KOBO && !payout.adminReleased) {
      tx.update(ref, { status: "held", reason: "₦300,000 or more: waiting for admin release.", updatedAt: new Date().toISOString() });
      return { action: "stop", status: "held" };
    }

    const payeeRef = db.collection(payout.type === "seller" ? "sellers" : "riders").doc(payout.payeeId);
    const payeeSnap = await tx.get(payeeRef);
    if (!payeeSnap.exists) {
      tx.update(ref, { status: "failed", reason: "The payee account no longer exists.", updatedAt: new Date().toISOString() });
      return { action: "stop", status: "failed" };
    }
    const bank = payeeSnap.data()?.bank as PayoutBankAccount | undefined;
    if (!bank?.recipientCode) {
      tx.update(ref, {
        status: "no_bank",
        reason: "Waiting for a payout account. Add one in Settings.",
        updatedAt: new Date().toISOString(),
      });
      return { action: "stop", status: "no_bank" };
    }

    const changedAt = bank.changedAt ? Date.parse(bank.changedAt) : NaN;
    if (!Number.isNaN(changedAt) && now - changedAt < BANK_CHANGE_HOLD_MS) {
      tx.update(ref, {
        status: "held",
        reason: "The payout account changed recently. Payouts wait 24 hours after a change.",
        updatedAt: new Date().toISOString(),
      });
      return { action: "stop", status: "held" };
    }

    tx.update(ref, {
      status: "processing",
      reason: null,
      attempts: (payout.attempts ?? 0) + 1,
      updatedAt: new Date().toISOString(),
    });
    return { action: "send", payout, recipientCode: bank.recipientCode };
  });

  if (claim.action === "stop") return claim.status;

  const { payout, recipientCode } = claim;
  try {
    const transfer = await initiateTransfer({
      amountKobo: payout.amountKobo,
      recipientCode,
      reference: payout.reference,
      reason: `OgoBest ${payout.type === "seller" ? "sale" : "delivery"} ${payout.orderCode}`,
    });
    return applyPaystackStatus(id, transfer.status);
  } catch (error) {
    // The request may have reached Paystack even though this side failed. Check before marking failed.
    try {
      const existing = await verifyTransfer(payout.reference);
      return applyPaystackStatus(id, existing.status);
    } catch {
      const message = error instanceof Error ? error.message : "Transfer failed.";
      await setStatus(id, "failed", message.slice(0, 300));
      return "failed";
    }
  }
}

/** Settles a payout from Paystack's own record of the transfer. Used by the webhook and the cron check. */
export async function settlePayoutByReference(reference: string): Promise<PayoutStatus | null> {
  const db = requireDb();
  const snap = await db.collection("payouts").where("reference", "==", reference).limit(1).get();
  if (snap.empty) return null;
  const id = snap.docs[0].id;
  try {
    const transfer = await verifyTransfer(reference);
    return applyPaystackStatus(id, transfer.status);
  } catch {
    return null;
  }
}

/** Daily job: sends every payout that is queued, held (now due), waiting for an account, or failed, and checks old ones still processing. */
export async function retryDuePayouts(): Promise<number> {
  const db = requireDb();
  const due = await db.collection("payouts").where("status", "in", RETRYABLE_STATUSES).limit(100).get();
  let sent = 0;
  for (const doc of due.docs) {
    try {
      const status = await processPayout(doc.id);
      if (status === "paid" || status === "processing") sent += 1;
    } catch (error) {
      console.error("[payout-retry]", doc.id, error);
    }
  }

  const stale = await db.collection("payouts").where("status", "==", "processing").limit(100).get();
  const cutoff = Date.now() - STALE_PROCESSING_MS;
  for (const doc of stale.docs) {
    const payout = doc.data() as Payout;
    if (Date.parse(payout.updatedAt) > cutoff) continue;
    try {
      await verifyTransfer(payout.reference).then((transfer) => applyPaystackStatus(doc.id, transfer.status));
    } catch {
      // Paystack has no record of it. Mark failed so the next run can send it again.
      await setStatus(doc.id, "failed", "Paystack has no record of this transfer.");
    }
  }
  return sent;
}

/** Runs after an order closes: creates its payouts and sends the ones that are ready. Never throws past the caller's try/catch. */
export async function payOutOrder(orderId: string): Promise<void> {
  await createOrderPayouts(orderId);
  const db = requireDb();
  const snap = await db.collection("payouts").where("orderId", "==", orderId).get();
  for (const doc of snap.docs) {
    try {
      await processPayout(doc.id);
    } catch (error) {
      console.error("[payout-send]", doc.id, error);
    }
  }
}

/** Admin: releases a payout that is on hold and sends it again. */
export async function releaseAndRetryPayout(id: string): Promise<PayoutStatus> {
  const db = requireDb();
  const snap = await db.collection("payouts").doc(id).get();
  if (!snap.exists) throw new Error("Payout not found.");
  const payout = snap.data() as Payout;
  if (payout.status === "paid" || payout.status === "processing") {
    throw new Error("This payout is already being paid.");
  }
  await db.collection("payouts").doc(id).update({ adminReleased: true, updatedAt: new Date().toISOString() });
  return processPayout(id);
}

/** Admin: every payout, newest first. */
export async function listAllPayouts(limit = 200): Promise<Payout[]> {
  const snap = await requireDb().collection("payouts").orderBy("createdAt", "desc").limit(limit).get();
  return snap.docs.map((doc) => ({ ...(doc.data() as Omit<Payout, "id">), id: doc.id }) as Payout);
}

/** A seller's or rider's own payouts, newest first. */
export async function listPayoutsForPayee(payeeId: string, limit = 50): Promise<Payout[]> {
  const snap = await requireDb().collection("payouts").where("payeeId", "==", payeeId).limit(limit).get();
  return snap.docs
    .map((doc) => ({ ...(doc.data() as Omit<Payout, "id">), id: doc.id }) as Payout)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
