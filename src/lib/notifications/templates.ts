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
  return { category: "orders", to: input.to, subject, html, text: body };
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
  return { category: "orders", to: input.to, subject, html, text: body };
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
  return { category: "payouts", to: input.to, subject, html, text: body };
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
  return { category: "payouts", to: input.to, subject, html, text: body };
}

export function riderApproved(input: { to: string; name: string }): EmailMessage {
  const name = input.name.trim() || "there";
  const subject = "Your OgoBest rider application has been approved";
  const html = layout(
    "Your rider application is approved",
    `<p style="margin:0 0 12px">Hi ${escapeHtml(name)}, your rider application has been approved. You can now sign in and open your rider workspace.</p>`,
    `${SITE}/business/rider`,
    "Open rider workspace",
  );
  const body = text([
    `Hi ${name}, your rider application has been approved.`,
    `Open your rider workspace: ${SITE}/business/rider`,
  ]);
  return { category: "accounts", to: input.to, subject, html, text: body };
}

export type ApplicantRole = "seller" | "officer" | "rider";
const ROLE_LABEL: Record<ApplicantRole, string> = { seller: "seller", officer: "collection officer", rider: "rider" };
const ROLE_PATH: Record<ApplicantRole, string> = { seller: "/business/seller", officer: "/business/collection", rider: "/business/rider" };

export function applicationDecision(input: { to: string; name: string; role: ApplicantRole; approved: boolean }): EmailMessage {
  const name = input.name.trim() || "there";
  const label = ROLE_LABEL[input.role];
  const subject = input.approved
    ? `Your ${label} application has been approved`
    : `Update on your ${label} application`;
  const message = input.approved
    ? `Hi ${escapeHtml(name)}, your ${label} application has been approved. You can now sign in and open your workspace.`
    : `Hi ${escapeHtml(name)}, we are unable to approve your ${label} application at this time. Contact support if you have questions.`;
  const html = layout(
    input.approved ? "Application approved" : "Application update",
    `<p style="margin:0 0 12px">${message}</p>`,
    input.approved ? `${SITE}${ROLE_PATH[input.role]}` : undefined,
    input.approved ? "Open your workspace" : "Contact support",
  );
  const body = text([
    input.approved
      ? `Hi ${name}, your ${label} application has been approved. Open your workspace: ${SITE}${ROLE_PATH[input.role]}`
      : `Hi ${name}, we are unable to approve your ${label} application at this time. Contact support at support@ogobestboutique.com.ng.`,
  ]);
  return { category: "accounts", to: input.to, subject, html, text: body };
}

export function orderStageToCustomer(input: {
  to: string;
  orderCode: string;
  stage: "out_for_delivery" | "delivered";
  totalKobo: number;
}): EmailMessage {
  const delivered = input.stage === "delivered";
  const subject = delivered
    ? `Order ${input.orderCode} has been delivered`
    : `Order ${input.orderCode} is out for delivery`;
  const message = delivered
    ? `Your order <strong>${escapeHtml(input.orderCode)}</strong> has been delivered. Please confirm you received it in your tracking page.`
    : `Your order <strong>${escapeHtml(input.orderCode)}</strong> is out for delivery and on its way to you.`;
  const html = layout(
    delivered ? "Delivered" : "Out for delivery",
    `<p style="margin:0 0 12px">${message}</p>`,
    `${SITE}/track-order`,
    "Track your order",
  );
  const body = text([
    delivered
      ? `Your order ${input.orderCode} has been delivered. Please confirm receipt at ${SITE}/track-order`
      : `Your order ${input.orderCode} is out for delivery.`,
  ]);
  return { category: "orders", to: input.to, subject, html, text: body };
}

export function adminNewApplication(input: { to: string; role: ApplicantRole; applicantName: string; email: string }): EmailMessage {
  const label = ROLE_LABEL[input.role];
  const subject = `New ${label} application: ${input.applicantName || input.email}`;
  const html = layout(
    `New ${label} application`,
    `<p style="margin:0 0 12px">${escapeHtml(input.applicantName || "An applicant")} (${escapeHtml(input.email)}) has applied as a ${label}. Review it in the admin dashboard.</p>`,
    `${SITE}/admin`,
    "Open admin dashboard",
  );
  const body = text([
    `${input.applicantName || "An applicant"} (${input.email}) has applied as a ${label}.`,
    `Review it: ${SITE}/admin`,
  ]);
  return { category: "accounts", to: input.to, subject, html, text: body };
}

export interface WelcomeDetails {
  name: string;
  email: string;
  phone: string;
  whatsapp: string;
  state: string;
  address: string;
  nearestBusStop: string;
}

/** Sent once after a customer finishes sign-up. Shows the details they gave so they can check them. */
export function welcomeCustomer(input: { to: string } & WelcomeDetails): EmailMessage {
  const name = input.name.trim() || "there";
  const rows: Array<[string, string]> = [
    ["Name", input.name],
    ["Email", input.email],
    ["Phone", input.phone],
    ["WhatsApp", input.whatsapp],
    ["State", input.state],
    ["Delivery address", input.address],
    ["Nearest bus stop", input.nearestBusStop],
  ];
  const table = rows
    .filter(([, value]) => value && value.trim())
    .map(
      ([label, value]) =>
        `<tr><td style="padding:6px 12px 6px 0;color:#6B6B6B;vertical-align:top">${label}</td><td style="padding:6px 0">${escapeHtml(value)}</td></tr>`,
    )
    .join("");
  const subject = "Welcome to OgoBest Boutique: your account details";
  const html = layout(
    "Welcome to OgoBest Boutique",
    `<p style="margin:0 0 12px">Hi ${escapeHtml(name)}, your account is ready. Here are the details you gave us:</p><table style="border-collapse:collapse;margin-top:8px">${table}</table><p style="margin:14px 0 0">If anything is wrong, update it in your account or reply to this email.</p>`,
    `${SITE}/account`,
    "Open your account",
  );
  const lines = rows.filter(([, value]) => value && value.trim()).map(([label, value]) => `${label}: ${value}`);
  const body = text([`Hi ${name}, your account is ready. Here are the details you gave us:`, ...lines, `Account: ${SITE}/account`]);
  return { category: "accounts", to: input.to, subject, html, text: body };
}

/** Sent right after a seller, rider or officer submits an application. Says it is under review and what happens next. */
export function applicationReceived(input: { to: string; name: string; role: ApplicantRole }): EmailMessage {
  const name = input.name.trim() || "there";
  const label = ROLE_LABEL[input.role];
  const workspace = `${SITE}${ROLE_PATH[input.role]}`;
  const subject = `We received your ${label} application`;
  const html = layout(
    "Your application is under review",
    `<p style="margin:0 0 12px">Hi ${escapeHtml(name)},</p>` +
      `<p style="margin:0 0 12px">Thank you for applying to join OgoBest Boutique as a ${label}. Your application is now under review.</p>` +
      `<p style="margin:0 0 12px">We will email you as soon as it has been approved. You can start working with us once your account is verified. Until then, there is nothing you need to do.</p>` +
      `<p style="margin:0">Your workspace: <a href="${workspace}" style="color:#111111">${workspace}</a></p>`,
  );
  const body = text([
    `Hi ${name},`,
    "",
    `Thank you for applying to join OgoBest Boutique as a ${label}. Your application is now under review.`,
    "",
    "We will email you as soon as it has been approved. You can start working with us once your account is verified. Until then, there is nothing you need to do.",
    "",
    `Your workspace: ${workspace}`,
    "",
    "If you have any questions, reply to this email.",
  ]);
  return { category: "accounts", to: input.to, subject, html, text: body };
}

/** Tells a customer that items from their order were cancelled and a refund is owed. */
export function refundOwed(input: { to: string; name: string; orderCode: string; amountKobo: number }): EmailMessage {
  const name = input.name.trim() || "there";
  const amount = formatNaira(input.amountKobo);
  const trackUrl = `${SITE}/track`;
  const subject = `Refund of ${amount} for order ${input.orderCode}`;
  const html = layout(
    "A refund is due on your order",
    `<p style="margin:0 0 12px">Hi ${escapeHtml(name)},</p>` +
      `<p style="margin:0 0 12px">Part of order <strong>${escapeHtml(input.orderCode)}</strong> could not be delivered because the seller did not hand it over in time. The cancelled items come to <strong>${amount}</strong>, and we will refund that amount to you.</p>` +
      `<p style="margin:0 0 12px">To receive the refund, add your bank account on the tracking page using your order code and phone number. Nothing else is needed.</p>`,
    trackUrl,
    "Add my bank details",
  );
  const body = text([
    `Hi ${name},`,
    "",
    `Part of order ${input.orderCode} could not be delivered because the seller did not hand it over in time. The cancelled items come to ${amount}, and we will refund that amount to you.`,
    "",
    `To receive the refund, add your bank account on the tracking page using your order code and phone number: ${trackUrl}`,
  ]);
  return { category: "orders", to: input.to, subject, html, text: body };
}
