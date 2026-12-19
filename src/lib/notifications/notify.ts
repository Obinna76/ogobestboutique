import "server-only";
import { getAdminDb } from "@/lib/firebase/admin";
import { sendEmail, type EmailMessage } from "@/lib/notifications/send";

const RETRY_WINDOW_MS = 24 * 60 * 60 * 1000;
const RETRY_BATCH = 100;

/**
 * Sends an email once per key. The record `notifications/{key}` is created first with create(),
 * so a repeated webhook or cron run finds it and sends nothing. The full message is stored so a
 * failed send can be retried later. Never throws.
 */
export async function notifyOnce(key: string, build: () => EmailMessage | null): Promise<void> {
  try {
    const db = getAdminDb();
    if (!db) return;
    const message = build();
    if (!message) return;
    const ref = db.collection("notifications").doc(safeId(key));
    const now = new Date().toISOString();
    try {
      await ref.create({ key, ...message, status: "pending", attempts: 1, createdAt: now, updatedAt: now });
    } catch {
      return; // already sent, or being sent now
    }
    const ok = await sendEmail(message);
    await ref.update({ status: ok ? "sent" : "failed", updatedAt: new Date().toISOString() });
  } catch (error) {
    console.error("[notify] Failed.", error instanceof Error ? error.message : error);
  }
}

/**
 * Daily retry: resends failed emails from the last 24 hours. Emails older than that are marked
 * "expired" so they are not sent late. Returns how many were sent.
 */
export async function retryFailedNotifications(now: Date = new Date()): Promise<number> {
  const db = getAdminDb();
  if (!db) return 0;
  const snapshot = await db.collection("notifications").where("status", "==", "failed").limit(RETRY_BATCH).get();
  let sent = 0;
  for (const doc of snapshot.docs) {
    const data = doc.data() as EmailMessage & { createdAt: string; attempts?: number };
    const age = now.getTime() - Date.parse(data.createdAt);
    if (age > RETRY_WINDOW_MS || !data.html) {
      await doc.ref.update({ status: "expired", updatedAt: now.toISOString() });
      continue;
    }
    const ok = await sendEmail(data);
    await doc.ref.update({
      status: ok ? "sent" : "failed",
      attempts: (data.attempts ?? 1) + 1,
      updatedAt: now.toISOString(),
    });
    if (ok) sent += 1;
  }
  return sent;
}

function safeId(key: string): string {
  return key.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 300);
}
