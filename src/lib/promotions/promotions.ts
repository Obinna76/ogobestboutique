import "server-only";
import { FieldPath } from "firebase-admin/firestore";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";
import { sendEmail, type EmailMessage } from "@/lib/notifications/send";
import { renderPromotionEmail } from "@/lib/promotions/email-template";
import { oneClickUnsubscribeEndpoint, unsubscribeUrl } from "@/lib/promotions/unsubscribe";
import type { Promotion, PromotionInput, PromotionStats } from "@/lib/promotions/types";

/** Customers per request. Resend allows about 2 sends a second, so pacing keeps each batch inside the time limit. */
export const BATCH_SIZE = 40;
const PACING_MS = 550;

function requireDb() {
  const db = getAdminDb();
  if (!db) throw new Error("Firebase is not configured.");
  return db;
}

function emptyStats(): PromotionStats {
  return { total: 0, sent: 0, failed: 0, cursor: null, startedAt: null, finishedAt: null };
}

function toPromotion(id: string, data: Record<string, unknown>): Promotion {
  return { ...(data as Omit<Promotion, "id">), id };
}

export async function listPromotions(): Promise<Promotion[]> {
  const snap = await requireDb().collection("promotions").orderBy("createdAt", "desc").limit(100).get();
  return snap.docs.map((d) => toPromotion(d.id, d.data()));
}

export async function getPromotion(id: string): Promise<Promotion | null> {
  const snap = await requireDb().collection("promotions").doc(id).get();
  return snap.exists ? toPromotion(snap.id, snap.data() ?? {}) : null;
}

export async function createPromotion(input: PromotionInput): Promise<Promotion> {
  const now = new Date().toISOString();
  const ref = requireDb().collection("promotions").doc();
  const data = { ...input, status: "draft" as const, stats: emptyStats(), createdAt: now, updatedAt: now };
  await ref.set(data);
  return toPromotion(ref.id, data);
}

export class PromotionLockedError extends Error {}

/** Only drafts can be edited. Once sending starts, the content is locked so every email matches. */
export async function updatePromotion(id: string, input: PromotionInput): Promise<Promotion | null> {
  const db = requireDb();
  const ref = db.collection("promotions").doc(id);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return null;
    const current = toPromotion(snap.id, snap.data() ?? {});
    if (current.status !== "draft") throw new PromotionLockedError("This promotion has already started sending and can no longer be edited.");
    const now = new Date().toISOString();
    const next = { ...input, updatedAt: now };
    tx.update(ref, next);
    return { ...current, ...next };
  });
}

export async function deletePromotion(id: string): Promise<"deleted" | "missing" | "locked"> {
  const db = requireDb();
  const ref = db.collection("promotions").doc(id);
  const snap = await ref.get();
  if (!snap.exists) return "missing";
  if (snap.data()?.status !== "draft") return "locked";
  await ref.delete();
  return "deleted";
}

/** Customers with an email who have not unsubscribed. */
export async function audienceCount(): Promise<number> {
  const db = requireDb();
  const [users, optOuts] = await Promise.all([
    db.collection("users").select("email").get(),
    db.collection("emailOptOuts").select().get(),
  ]);
  const optedOut = new Set(optOuts.docs.map((d) => d.id));
  return users.docs.filter((d) => {
    const email = d.get("email");
    return typeof email === "string" && email.trim() !== "" && !optedOut.has(d.id);
  }).length;
}

export async function setOptOut(uid: string, email: string, optOut: boolean): Promise<void> {
  const db = requireDb();
  const ref = db.collection("emailOptOuts").doc(uid);
  if (optOut) await ref.set({ email, at: new Date().toISOString() });
  else await ref.delete();
}

export async function isOptedOut(uid: string): Promise<boolean> {
  const snap = await requireDb().collection("emailOptOuts").doc(uid).get();
  return snap.exists;
}

function buildMessage(promotion: Promotion, to: string, uid: string): EmailMessage | null {
  const link = unsubscribeUrl(uid);
  const oneClick = oneClickUnsubscribeEndpoint(uid);
  if (!link || !oneClick) return null;
  const { html, text } = renderPromotionEmail(promotion, link);
  return {
    category: "promotions",
    to,
    subject: promotion.subject,
    html,
    text,
    headers: {
      "List-Unsubscribe": `<${oneClick}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
  };
}

/** Sends a single test to the admin's own inbox. Does not touch the campaign stats. */
export async function sendPromotionTest(promotion: Promotion, adminUid: string): Promise<boolean> {
  const auth = getAdminAuth();
  if (!auth) throw new Error("Firebase is not configured.");
  const user = await auth.getUser(adminUid);
  if (!user.email) throw new Error("Your admin account has no email address.");
  const message = buildMessage(promotion, user.email, `test-${adminUid}`);
  if (!message) throw new Error("UNSUBSCRIBE_SECRET or CRON_SECRET must be set before emails can be sent.");
  return sendEmail({ ...message, subject: `[Test] ${promotion.subject}` });
}

export interface BatchResult {
  sent: number;
  failed: number;
  total: number;
  done: boolean;
  skippedOptOut: number;
}

/**
 * Sends the next batch of customers. Each customer is recorded, so a repeated or resumed batch
 * never emails the same person twice. Stops with status "sent" once the list is exhausted.
 */
export async function sendNextBatch(id: string): Promise<BatchResult> {
  const db = requireDb();
  const ref = db.collection("promotions").doc(id);
  const promotion = await getPromotion(id);
  if (!promotion) throw new Error("Promotion not found.");
  if (promotion.status === "sent") {
    return { sent: 0, failed: promotion.stats.failed, total: promotion.stats.total, done: true, skippedOptOut: 0 };
  }

  if (promotion.status === "draft") {
    if (!promotion.subject || !promotion.headline) throw new Error("Add a subject and headline before sending.");
    const total = await audienceCount();
    await ref.update({
      status: "sending",
      stats: { ...promotion.stats, total, startedAt: new Date().toISOString() },
      updatedAt: new Date().toISOString(),
    });
    promotion.status = "sending";
    promotion.stats = { ...promotion.stats, total, startedAt: new Date().toISOString() };
  }

  let query = db.collection("users").orderBy(FieldPath.documentId()).limit(BATCH_SIZE);
  if (promotion.stats.cursor) query = query.startAfter(promotion.stats.cursor);
  const page = await query.get();

  let sent = 0;
  let failed = 0;
  let skippedOptOut = 0;
  for (const doc of page.docs) {
    const uid = doc.id;
    const email = doc.get("email");
    if (typeof email !== "string" || !email.trim()) continue;

    const already = await db.collection("promotions").doc(id).collection("recipients").doc(uid).get();
    if (already.exists) continue;
    if (await isOptedOut(uid)) {
      skippedOptOut += 1;
      continue;
    }

    const message = buildMessage(promotion, email.trim(), uid);
    const ok = message ? await sendEmail(message) : false;
    sent += ok ? 1 : 0;
    failed += ok ? 0 : 1;
    await ref.collection("recipients").doc(uid).set({ status: ok ? "sent" : "failed", at: new Date().toISOString() });
    await new Promise((resolve) => setTimeout(resolve, PACING_MS));
  }

  const lastId = page.docs.length ? page.docs[page.docs.length - 1].id : promotion.stats.cursor;
  const done = page.docs.length < BATCH_SIZE;
  const nextStats: PromotionStats = {
    ...promotion.stats,
    sent: promotion.stats.sent + sent,
    failed: promotion.stats.failed + failed,
    cursor: lastId,
    finishedAt: done ? new Date().toISOString() : null,
  };
  await ref.update({
    status: done ? "sent" : "sending",
    stats: nextStats,
    updatedAt: new Date().toISOString(),
  });

  return { sent, failed, total: nextStats.total, done, skippedOptOut };
}

/** The promotion whose banner is switched on and whose date window includes now. */
export async function activeBanner(now: Date = new Date()): Promise<Promotion | null> {
  const snap = await requireDb().collection("promotions").where("banner.enabled", "==", true).limit(20).get();
  const live = snap.docs
    .map((d) => toPromotion(d.id, d.data()))
    .filter((p) => {
      const { startsAt, endsAt } = p.banner;
      if (startsAt && Date.parse(startsAt) > now.getTime()) return false;
      if (endsAt && Date.parse(endsAt) < now.getTime()) return false;
      return !!p.banner.text.trim();
    });
  return live[0] ?? null;
}
