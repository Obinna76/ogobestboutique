/** Email promotions move draft → sending → sent. Posts move draft ⇄ published (no email). */
export type PromotionStatus = "draft" | "sending" | "sent" | "published";

/** "email": sent to customers by email and optionally shown on the storefront. "post_only": storefront only. */
export type PromotionChannel = "email" | "post_only";

export interface PromotionBanner {
  enabled: boolean;
  text: string;
  startsAt: string | null;
  endsAt: string | null;
}

export interface PromotionStats {
  total: number;
  sent: number;
  failed: number;
  /** Last customer user ID processed. The next batch starts after it. */
  cursor: string | null;
  startedAt: string | null;
  finishedAt: string | null;
}

export interface Promotion {
  id: string;
  /** Internal name, shown only in the admin list. */
  name: string;
  channel: PromotionChannel;
  subject: string;
  preheader: string;
  headline: string;
  /** Paragraphs separated by a blank line. */
  body: string;
  heroImageUrl: string;
  ctaLabel: string;
  ctaUrl: string;
  banner: PromotionBanner;
  status: PromotionStatus;
  stats: PromotionStats;
  createdAt: string;
  updatedAt: string;
}

/** The fields an admin can write. Status and stats are managed by the server. */
export type PromotionInput = Pick<
  Promotion,
  "name" | "channel" | "subject" | "preheader" | "headline" | "body" | "heroImageUrl" | "ctaLabel" | "ctaUrl" | "banner"
>;

export const SUBJECT_MAX = 120;
export const HEADLINE_MAX = 90;
export const BODY_MAX = 3000;

/** Whether a promotion is on the storefront right now: switched on, and inside its date window. */
export function isLiveNow(p: Pick<Promotion, "banner">, now: Date = new Date()): boolean {
  if (!p.banner.enabled) return false;
  const { startsAt, endsAt } = p.banner;
  if (startsAt && Date.parse(startsAt) > now.getTime()) return false;
  if (endsAt && Date.parse(endsAt) < now.getTime()) return false;
  return true;
}
