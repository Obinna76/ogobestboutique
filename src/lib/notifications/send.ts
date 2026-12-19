import "server-only";

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
}

const RESEND_URL = "https://api.resend.com/emails";
const TIMEOUT_MS = 8000;
/** Where customers' replies go. Must be a real mailbox on the verified domain. */
const SUPPORT_EMAIL = process.env.SUPPORT_EMAIL || "support@ogobestboutique.com.ng";

/**
 * Sends one email through Resend. Returns false when email is not configured or the send fails.
 * Never throws: an email problem must not break an order, payment or payout.
 */
export async function sendEmail(message: EmailMessage): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) {
    console.warn("[email] RESEND_API_KEY or EMAIL_FROM is not set; email not sent.");
    return false;
  }
  try {
    const response = await fetch(RESEND_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: [message.to],
        reply_to: SUPPORT_EMAIL,
        subject: message.subject,
        html: message.html,
        text: message.text,
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) {
      console.error(`[email] Resend responded ${response.status}.`);
      return false;
    }
    return true;
  } catch (error) {
    console.error("[email] Send failed.", error instanceof Error ? error.message : error);
    return false;
  }
}
