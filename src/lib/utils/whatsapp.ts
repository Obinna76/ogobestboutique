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
