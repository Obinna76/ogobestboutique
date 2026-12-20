import type { Promotion } from "@/lib/promotions/types";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://www.ogobestboutique.com.ng";

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);
}

/** Only Cloudinary-hosted https images may be embedded. */
export function isSafeImageUrl(url: string): boolean {
  return /^https:\/\/res\.cloudinary\.com\//.test(url);
}

/** Only https links may be used as the button. */
export function isSafeLinkUrl(url: string): boolean {
  return /^https:\/\/[^\s]+$/.test(url);
}

/**
 * Builds the HTML and plain-text bodies of a promotion. Used both for the admin preview and for
 * the real send, so what the admin previews is exactly what customers receive.
 */
export function renderPromotionEmail(
  promotion: Pick<Promotion, "subject" | "preheader" | "headline" | "body" | "heroImageUrl" | "ctaLabel" | "ctaUrl">,
  unsubscribeUrl: string,
): { html: string; text: string } {
  const paragraphs = promotion.body
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  const hero =
    promotion.heroImageUrl && isSafeImageUrl(promotion.heroImageUrl)
      ? `<img src="${escapeHtml(promotion.heroImageUrl)}" alt="" width="520" style="display:block;width:100%;max-width:520px;height:auto;border-radius:12px;margin:0 0 20px">`
      : "";
  const button =
    promotion.ctaLabel && promotion.ctaUrl && isSafeLinkUrl(promotion.ctaUrl)
      ? `<p style="margin:24px 0 0"><a href="${escapeHtml(promotion.ctaUrl)}" style="display:inline-block;background:#111111;color:#ffffff;text-decoration:none;padding:13px 24px;border-radius:999px;font-weight:600;font-size:14px">${escapeHtml(promotion.ctaLabel)}</a></p>`
      : "";
  const preheader = promotion.preheader
    ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeHtml(promotion.preheader)}</div>`
    : "";

  const html = `<!doctype html><html><body style="margin:0;background:#F6F4EF;font-family:Arial,Helvetica,sans-serif;color:#111111">
${preheader}
<div style="max-width:560px;margin:0 auto;padding:32px 20px">
<p style="margin:0 0 20px;font-size:13px;letter-spacing:.12em;text-transform:uppercase;color:#6B6B6B">OgoBest Boutique</p>
<div style="background:#ffffff;border:1px solid #E6E1D8;border-radius:16px;padding:28px">
${hero}
<h1 style="margin:0 0 16px;font-size:22px;line-height:1.3">${escapeHtml(promotion.headline)}</h1>
${paragraphs.map((p) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.6">${escapeHtml(p).replace(/\n/g, "<br>")}</p>`).join("\n")}
${button}
</div>
<p style="margin:20px 0 0;font-size:12px;line-height:1.6;color:#8A8A8A">You are receiving this because you have an account with OgoBest Boutique. <a href="${escapeHtml(unsubscribeUrl)}" style="color:#8A8A8A">Unsubscribe from promotional emails</a>.</p>
</div></body></html>`;

  const text = [
    promotion.headline,
    "",
    ...paragraphs,
    "",
    promotion.ctaLabel && promotion.ctaUrl && isSafeLinkUrl(promotion.ctaUrl) ? `${promotion.ctaLabel}: ${promotion.ctaUrl}` : "",
    "",
    `Unsubscribe from promotional emails: ${unsubscribeUrl}`,
    `OgoBest Boutique: ${SITE}`,
  ]
    .filter((line, i, all) => !(line === "" && all[i - 1] === ""))
    .join("\n");

  return { html, text };
}
