import { STORE_INFO } from "@/lib/constants/store";
import { formatNaira } from "@/lib/utils/currency";

/**
 * Build a WhatsApp click-to-chat URL with pre-filled text.
 */
export function buildWhatsAppUrl(
  message: string,
  phone: string = STORE_INFO.whatsappNumber,
): string {
  const cleanPhone = phone.replace(/[^\d]/g, "");
  const encoded = encodeURIComponent(message);
  return `https://wa.me/${cleanPhone}?text=${encoded}`;
}

/**
 * Accepts 0803…, +234803… or 234803… and returns digits in international form (234…) for wa.me links,
 * or null when the number is not a valid Nigerian mobile number.
 */
export function normalizeNigerianWhatsApp(input: string): string | null {
  const digits = input.replace(/[\s()+-]/g, "");
  const match = digits.match(/^(?:234|0)([789]\d{9})$/);
  return match ? `234${match[1]}` : null;
}

/** WhatsApp chat with a seller, prefilled with the order they are being asked about. */
export function buildSellerWhatsAppUrl(params: {
  sellerWhatsApp: string;
  sellerName: string;
  orderCode: string;
}): string | null {
  const phone = normalizeNigerianWhatsApp(params.sellerWhatsApp);
  if (!phone) return null;
  const message = `Hello ${params.sellerName}, this is OgoBest Boutique about order ${params.orderCode}. Please bring your items to the collection centre.`;
  return buildWhatsAppUrl(message, phone);
}

/**
 * Build a pre-filled WhatsApp inquiry link for a specific product & variant.
 */
export function buildProductWhatsAppUrl(params: {
  productName: string;
  priceKobo: number;
  size?: string;
  color?: string;
  productUrl?: string;
}): string {
  const variantText =
    params.size || params.color
      ? ` (${[params.color, params.size].filter(Boolean).join(", ")})`
      : "";
  const urlLine = params.productUrl ? `\nLink: ${params.productUrl}` : "";

  const message = `Hello OgoBest Boutique! I'm interested in:\n*${params.productName}*${variantText}\nPrice: ${formatNaira(params.priceKobo)}${urlLine}\nIs this available?`;
  return buildWhatsAppUrl(message);
}

/**
 * Build a pre-filled WhatsApp message for confirming a bank transfer order.
 */
export function buildTransferProofWhatsAppUrl(params: {
  orderCode: string;
  totalKobo: number;
  customerName: string;
}): string {
  const message = `Hello OgoBest Boutique! I just made a bank transfer for my order:\nOrder Code: *${params.orderCode}*\nName: ${params.customerName}\nAmount: ${formatNaira(params.totalKobo)}\nI'm attaching my payment receipt below.`;
  return buildWhatsAppUrl(message);
}
