import "server-only";
import { getAdminDb } from "@/lib/firebase/admin";
import { sendEmail, type EmailMessage } from "@/lib/notifications/send";

/**
 * Sends an email once per key. The key is written to `notifications/{key}` first with create(),
 * so a repeated webhook or cron run finds it and sends nothing. Never throws.
 * Email that fails is recorded as "failed" with its message so it can be retried later.
 */
export async function notifyOnce(key: string, build: () => EmailMessage | null): Promise<void> {
  try {
    const db = getAdminDb();
    if (!db) return;
    const ref = db.collection("notifications").doc(safeId(key));
    const message = build();
    if (!message) return;
    try {
      await ref.create({ key, to: message.to, subject: message.subject, status: "pending", createdAt: new Date().toISOString() });
    } catch {
      return; // already sent or in progress
    }
    const ok = await sendEmail(message);
    await ref.update({ status: ok ? "sent" : "failed", updatedAt: new Date().toISOString() });
  } catch (error) {
    console.error("[notify] Failed.", error instanceof Error ? error.message : error);
  }
}

function safeId(key: string): string {
  return key.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 300);
}
