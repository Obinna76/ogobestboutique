import "server-only";
import { metric } from "@vercel/functions";

/** Which sender address an email goes out from. Each one is a mailbox-free alias on the verified domain. */
export type EmailCategory = "orders" | "accounts" | "payouts" | "promotions";

export interface EmailMessage {
  category: EmailCategory;
  to: string;
  subject: string;
  html: string;
  text: string;
  /** Extra headers, e.g. List-Unsubscribe for marketing mail. */
  headers?: Record<string, string>;
}

const RESEND_URL = "https://api.resend.com/emails";
const TIMEOUT_MS = 8000;
const EMAIL_DOMAIN = "ogobestboutique.com.ng";
const DISPLAY_NAME = "OgoBest Boutique";
/** Where customers' replies go. Must be a real mailbox on the verified domain. */
const SUPPORT_EMAIL = process.env.SUPPORT_EMAIL || `support@${EMAIL_DOMAIN}`;

export function senderFor(category: EmailCategory): string {
  return `${DISPLAY_NAME} <${category}@${EMAIL_DOMAIN}>`;
}

/**
 * Sends one email through Resend. Returns false when email is not configured or the send fails.
 * Never throws: an email problem must not break an order, payment or payout.
 */
export async function sendEmail(message: EmailMessage): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  const startedAt = performance.now();
  if (!apiKey) {
    metric("email.send", 1, { outcome: "not_configured" });
    metric("email.send.duration_ms", performance.now() - startedAt);
    console.warn("[email] RESEND_API_KEY is not set; email not sent.");
    return false;
  }
  try {
    const response = await fetch(RESEND_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: senderFor(message.category),
        to: [message.to],
        reply_to: SUPPORT_EMAIL,
        subject: message.subject,
        html: message.html,
        text: message.text,
        ...(message.headers ? { headers: message.headers } : {}),
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) {
      metric("email.send", 1, { outcome: "provider_error" });
      console.error(`[email] Resend responded ${response.status}.`);
      return false;
    }
    metric("email.send", 1, { outcome: "success" });
    return true;
  } catch (error) {
    metric("email.send", 1, { outcome: "request_error" });
    console.error("[email] Send failed.", error instanceof Error ? error.message : error);
    return false;
  } finally {
    metric("email.send.duration_ms", performance.now() - startedAt);
  }
}
