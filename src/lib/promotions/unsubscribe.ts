import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://www.ogobestboutique.com.ng";

function secret(): string | null {
  return process.env.UNSUBSCRIBE_SECRET || process.env.CRON_SECRET || null;
}

/** A signed token for one customer. Unsubscribe links need no login, so the token proves the link is ours. */
export function unsubscribeToken(uid: string): string | null {
  const key = secret();
  if (!key) return null;
  return createHmac("sha256", key).update(`unsubscribe:${uid}`).digest("hex");
}

export function verifyUnsubscribeToken(uid: string, token: string): boolean {
  const expected = unsubscribeToken(uid);
  if (!expected || !token) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Link shown in the email footer and used for the one-click header. Null if the secret is not set. */
export function unsubscribeUrl(uid: string): string | null {
  const token = unsubscribeToken(uid);
  if (!token) return null;
  return `${SITE}/unsubscribe?u=${encodeURIComponent(uid)}&t=${token}`;
}

export function oneClickUnsubscribeEndpoint(uid: string): string | null {
  const token = unsubscribeToken(uid);
  if (!token) return null;
  return `${SITE}/api/unsubscribe?u=${encodeURIComponent(uid)}&t=${token}`;
}
