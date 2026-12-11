import "server-only";
import { getDeliveryFeeKobo, DELIVERY_ZONES } from "@/lib/constants/checkout";
import { getAdminDb } from "@/lib/firebase/admin";
import { getIntegrationReadiness } from "@/lib/utils/env";
import type { CheckoutFormValues } from "@/lib/validation/checkout";
import type {
  Order,
  OrderItem,
  PaymentStatus,
  Product,
  ProductVariant,
} from "@/types/store";

export interface CheckoutLine {
  productId: string;
  sku: string;
  quantity: number;
}

export interface CheckoutRequest {
  form: CheckoutFormValues;
  items: CheckoutLine[];
  /** Set only when the buyer sent a valid signed-in token. */
  userId?: string;
}

export class CheckoutError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

const CODE_COLLISION = "ORDER_CODE_COLLISION";
const MAX_CODE_ATTEMPTS = 5;

function generateOrderCode(): string {
  const year = new Date().getFullYear();
  const suffix = Math.floor(1000 + Math.random() * 9000);
  return `OGB-${year}-${suffix}`;
}

/** Firestore rejects `undefined` values, so drop them before writing. */
function withoutUndefined<T extends Record<string, unknown>>(value: T): T {
  return Object.fromEntries(
    Object.entries(value).filter(([, v]) => v !== undefined),
  ) as T;
}

/**
 * Creates an order in one Firestore transaction:
 * - prices come from the product documents, never from the client
 * - each (product, SKU) must be published and have enough stock
 * - stock is decremented in the same transaction, so overselling can't happen
 */
export async function createOrder(request: CheckoutRequest): Promise<Order> {
  const db = getAdminDb();
  if (!db) {
    throw new CheckoutError("The store is not connected to its database yet.", 503);
  }

  const { form, items } = request;
  if (form.paymentMethod === "paystack" && !getIntegrationReadiness().paystack) {
    throw new CheckoutError(
      "Card payment is not available yet. Please choose bank transfer or pay on pickup.",
      503,
    );
  }

  // Merge duplicate lines so the same SKU is checked against total quantity.
  const requested = new Map<string, CheckoutLine>();
  for (const line of items) {
    const key = `${line.productId}::${line.sku}`;
    const existing = requested.get(key);
    requested.set(key, existing ? { ...existing, quantity: existing.quantity + line.quantity } : { ...line });
  }
  const lines = Array.from(requested.values());
  const productIds = Array.from(new Set(lines.map((l) => l.productId)));

  for (let attempt = 0; attempt < MAX_CODE_ATTEMPTS; attempt++) {
    const orderCode = generateOrderCode();
    const orderId = orderCode.toLowerCase();
    const orderRef = db.collection("orders").doc(orderId);

    try {
      return await db.runTransaction(async (tx) => {
        const existing = await tx.get(orderRef);
        if (existing.exists) throw new Error(CODE_COLLISION);

        const productRefs = productIds.map((id) => db.collection("products").doc(id));
        const snapshots = await Promise.all(productRefs.map((ref) => tx.get(ref)));
        const products = new Map<string, Product>();
        snapshots.forEach((snap, index) => {
          if (snap.exists) {
            products.set(productIds[index], { ...(snap.data() as Omit<Product, "id">), id: snap.id });
          }
        });

        const orderItems: OrderItem[] = [];
        let subtotalKobo = 0;
        const updatedVariants = new Map<string, ProductVariant[]>();

        for (const line of lines) {
          const product = products.get(line.productId);
          if (!product || !product.isPublished) {
            throw new CheckoutError("One of the items in your cart is no longer available.", 409);
          }
          const variants = updatedVariants.get(product.id) ?? [...product.variants];
          const index = variants.findIndex((v) => v.sku === line.sku);
          const variant = variants[index];
          if (!variant) {
            throw new CheckoutError(`${product.name} is no longer available in that size/colour.`, 409);
          }
          if (variant.stock < line.quantity) {
            throw new CheckoutError(
              `Only ${variant.stock} left of ${product.name} (${variant.size}, ${variant.color}).`,
              409,
            );
          }

          variants[index] = { ...variant, stock: variant.stock - line.quantity };
          updatedVariants.set(product.id, variants);

          const unitPriceKobo = variant.priceOverrideKobo ?? product.priceKobo;
          subtotalKobo += unitPriceKobo * line.quantity;
          const imageIndex = variant.imageIndex ?? 0;
          orderItems.push({
            ...(product.sellerId ? { sellerId: product.sellerId } : {}),
            productId: product.id,
            slug: product.slug,
            name: product.name,
            imageUrl: product.images[imageIndex]?.url ?? product.images[0]?.url ?? "",
            sku: variant.sku,
            size: variant.size,
            color: variant.color,
            unitPriceKobo,
            quantity: line.quantity,
          });
        }

        const now = new Date().toISOString();
        const deliveryFeeKobo = getDeliveryFeeKobo(form.fulfillmentType, form.deliveryZone);
        const totalKobo = subtotalKobo + deliveryFeeKobo;
        const isPickup = form.fulfillmentType === "pickup";
        const paymentStatus: PaymentStatus =
          form.paymentMethod === "paystack"
            ? "pending"
            : form.paymentMethod === "bank_transfer"
              ? "awaiting_transfer"
              : "pay_on_pickup";
        const initialLocation = isPickup
          ? "OgoBest Boutique, Ogbete Main Market, Holy Ghost Park, Enugu"
          : "Order received at OgoBest Boutique, Enugu";
        const zoneInfo = DELIVERY_ZONES.find((z) => z.id === form.deliveryZone);
        const sellerIds = [
          ...new Set(orderItems.map((item) => item.sellerId).filter((id): id is string => Boolean(id))),
        ];

        const order: Order = withoutUndefined({
          id: orderId,
          orderCode,
          userId: request.userId,
          customer: withoutUndefined({
            fullName: form.fullName,
            phone: form.phone,
            email: form.email || undefined,
          }),
          fulfillmentType: form.fulfillmentType,
          deliveryZone: isPickup ? undefined : form.deliveryZone,
          deliveryAddress: isPickup
            ? undefined
            : [form.deliveryAddress, form.deliveryNote].filter(Boolean).join(" — "),
          items: orderItems,
          subtotalKobo,
          deliveryFeeKobo,
          totalKobo,
          paymentMethod: form.paymentMethod,
          paymentStatus,
          trackingStatus: "order_placed",
          sellerIds: sellerIds.length > 0 ? sellerIds : undefined,
          currentLocation: initialLocation,
          estimatedDelivery: isPickup
            ? "Ready during store hours (Mon–Sat, 8:00 AM–4:00 PM)"
            : zoneInfo?.eta,
          trackingHistory: [
            {
              status: "order_placed",
              title: "Order Placed",
              location: initialLocation,
              note:
                form.paymentMethod === "bank_transfer"
                  ? "Awaiting bank transfer confirmation via WhatsApp."
                  : form.paymentMethod === "pay_on_pickup"
                    ? "Reserved for Pay on Pickup at Ogbete Main Market."
                    : "Order created; awaiting Paystack payment.",
              timestamp: now,
            },
          ],
          createdAt: now,
          updatedAt: now,
        }) as Order;

        for (const [productId, variants] of updatedVariants) {
          tx.update(db.collection("products").doc(productId), {
            variants,
            updatedAt: now,
          });
        }
        tx.create(orderRef, order);
        return order;
      });
    } catch (error) {
      if (error instanceof Error && error.message === CODE_COLLISION) continue;
      throw error;
    }
  }

  throw new CheckoutError("Could not place the order right now. Please try again.", 500);
}

