import "server-only";
import type { EmailMessage } from "@/lib/notifications/send";
import { formatNaira } from "@/lib/utils/currency";

export interface OrderEmailLine {
  name: string;
  quantity: number;
  lineKobo: number;
}

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://www.ogobestboutique.com.ng";

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);
}

/** One branded layout for every email. `bodyHtml` must already be escaped. */
function layout(title: string, bodyHtml: string, ctaUrl?: string, ctaLabel?: string): string {
  const cta = ctaUrl
    ? `<p style="margin:28px 0 0"><a href="${ctaUrl}" style="display:inline-block;background:#111111;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:999px;font-weight:600;font-size:14px">${escapeHtml(ctaLabel ?? "Open")}</a></p>`
    : "";
  return `<!doctype html><html><body style="margin:0;background:#F6F4EF;font-family:Arial,Helvetica,sans-serif;color:#111111">
<div style="max-width:560px;margin:0 auto;padding:32px 20px">
<p style="margin:0 0 20px;font-size:13px;letter-spacing:.12em;text-transform:uppercase;color:#6B6B6B">OgoBest Boutique</p>
<div style="background:#ffffff;border:1px solid #E6E1D8;border-radius:16px;padding:28px">
<h1 style="margin:0 0 16px;font-size:20px">${escapeHtml(title)}</h1>
<div style="font-size:15px;line-height:1.6">${bodyHtml}</div>${cta}
</div>
<p style="margin:20px 0 0;font-size:12px;color:#8A8A8A">You are receiving this because of activity on your OgoBest Boutique account.</p>
</div></body></html>`;
}

function linesTable(lines: OrderEmailLine[]): string {
  const rows = lines
    .map(
      (l) =>
        `<tr><td style="padding:6px 0">${escapeHtml(l.name)} × ${l.quantity}</td><td style="padding:6px 0;text-align:right">${formatNaira(l.lineKobo)}</td></tr>`,
    )
    .join("");
  return `<table style="width:100%;border-collapse:collapse;margin-top:8px">${rows}</table>`;
}

function text(lines: string[]): string {
  return lines.join("\n");
}

export function orderPaidToCustomer(input: { to: string; orderCode: string; totalKobo: number; lines: OrderEmailLine[] }): EmailMessage {
  const subject = `Payment received for order ${input.orderCode}`;
  const html = layout(
    "Payment received",
    `<p style="margin:0 0 12px">Thank you. We have received your payment for order <strong>${escapeHtml(input.orderCode)}</strong>.</p>${linesTable(input.lines)}<p style="margin:14px 0 0"><strong>Total: ${formatNaira(input.totalKobo)}</strong></p>`,
    `${SITE}/track-order`,
    "Track your order",
  );
  const body = text([
    `We have received your payment for order ${input.orderCode}.`,
    ...input.lines.map((l) => `${l.name} x${l.quantity}: ${formatNaira(l.lineKobo)}`),
    `Total: ${formatNaira(input.totalKobo)}`,
    `Track your order: ${SITE}/track-order`,
  ]);
  return { to: input.to, subject, html, text: body };
}

export function orderPaidToSeller(input: { to: string; businessName: string; orderCode: string; lines: OrderEmailLine[] }): EmailMessage {
  const subject = `New order ${input.orderCode}`;
  const html = layout(
    "You have a new order",
    `<p style="margin:0 0 12px">Hi ${escapeHtml(input.businessName)}, order <strong>${escapeHtml(input.orderCode)}</strong> is paid. Please prepare these items.</p>${linesTable(input.lines)}`,
    `${SITE}/business/seller`,
    "Open your dashboard",
  );
  const body = text([
    `Order ${input.orderCode} is paid. Please prepare these items:`,
    ...input.lines.map((l) => `${l.name} x${l.quantity}`),
    `Dashboard: ${SITE}/business/seller`,
  ]);
  return { to: input.to, subject, html, text: body };
}

export function payoutSent(input: { to: string; name: string; amountKobo: number; orderCode: string }): EmailMessage {
  const subject = `Payout of ${formatNaira(input.amountKobo)} sent`;
  const html = layout(
    "Payout sent",
    `<p style="margin:0 0 12px">Hi ${escapeHtml(input.name)}, <strong>${formatNaira(input.amountKobo)}</strong> for order ${escapeHtml(input.orderCode)} has been sent to your bank account.</p>`,
    `${SITE}/business`,
    "View payouts",
  );
  const body = text([
    `Hi ${input.name}, ${formatNaira(input.amountKobo)} for order ${input.orderCode} has been sent to your bank account.`,
    `Details: ${SITE}/business`,
  ]);
  return { to: input.to, subject, html, text: body };
}

export function payoutFailed(input: { to: string; name: string; amountKobo: number; orderCode: string }): EmailMessage {
  const subject = `Payout of ${formatNaira(input.amountKobo)} could not be sent`;
  const html = layout(
    "Payout could not be sent",
    `<p style="margin:0 0 12px">Hi ${escapeHtml(input.name)}, the payout of <strong>${formatNaira(input.amountKobo)}</strong> for order ${escapeHtml(input.orderCode)} could not be sent. We will retry automatically. Check your payout account in Settings if this continues.</p>`,
    `${SITE}/business`,
    "Check payout account",
  );
  const body = text([
    `Hi ${input.name}, the payout of ${formatNaira(input.amountKobo)} for order ${input.orderCode} could not be sent.`,
    `We will retry automatically. Check your payout account: ${SITE}/business`,
  ]);
  return { to: input.to, subject, html, text: body };
}
