import type { SelfieRecord } from "@/lib/business/selfie-schema";
export type CategorySlug =
  | "womens-wear"
  | "mens-wear"
  | "shoes"
  | "bags"
  | "accessories";

export interface CategoryInfo {
  slug: CategorySlug;
  name: string;
  description: string;
}

export interface ProductImage {
  publicId: string;
  url: string;
  alt: string;
  width?: number;
  height?: number;
}

export interface ProductVariant {
  sku: string;
  size: string;
  color: string;
  colorHex: string;
  stock: number;
  imageIndex?: number;
  priceOverrideKobo?: number;
}

export interface Product {
  id: string;
  /** Nigerian state id the goods are sold from. Seller products copy the seller's state. */
  state?: string;
  slug: string;
  name: string;
  description: string;
  category: CategorySlug;
  priceKobo: number;
  compareAtPriceKobo?: number;
  images: ProductImage[];
  variants: ProductVariant[];
  featured: boolean;
  isNewArrival: boolean;
  isPublished: boolean;
  tags: string[];
  createdAt: string;
  updatedAt: string;
  /** Real like count, maintained only by the server like API. */
  likeCount?: number;
  /** Starting likes added by the admin. Shown on top of real likes. */
  likeBoost?: number;
  /** Set when a seller posted the product. Admin products have no seller. */
  sellerId?: string;
  /** Seller products stay hidden until an admin approves them. */
  reviewStatus?: ProductReviewStatus;
}

export type ProductReviewStatus = "pending" | "approved" | "rejected";

export interface CartItem {
  productId: string;
  /** Nigerian state id the item is sold from. Decides the same-state or other-state delivery fee. */
  originState?: string;
  slug: string;
  name: string;
  imageUrl: string;
  sku: string;
  size: string;
  color: string;
  colorHex: string;
  unitPriceKobo: number;
  quantity: number;
  maxStock: number;
}

export type FulfillmentType = "delivery" | "pickup";

export type DeliveryZone = "enugu_metro" | "interstate";

export type PaymentMethod = "paystack" | "bank_transfer" | "pay_on_pickup" | "pay_on_delivery";

export type PaymentStatus =
  | "pending"
  | "awaiting_transfer"
  | "paid"
  | "pay_on_pickup"
  | "pay_on_delivery"
  | "failed"
  | "refunded";

export type TrackingStatus =
  | "order_placed"
  | "payment_confirmed"
  | "packed"
  | "dispatched"
  | "in_transit"
  | "out_for_delivery"
  | "ready_for_pickup"
  | "delivered"
  | "picked_up"
  | "cancelled";

export interface TrackingEvent {
  status: TrackingStatus;
  title: string;
  location: string;
  note?: string;
  /** True when the stage was reached by a system step (payment, packing, hand-over) rather than typed by the admin. */
  automatic?: boolean;
  timestamp: string;
}

export type RiderStatus = "pending" | "approved" | "rejected";

/** A rider who applied on the site and was approved by the admin. */
export interface Rider {
  /** Live selfie taken at application (private frames). */
  selfie?: SelfieRecord;
  id: string;
  email: string;
  name: string;
  /** Kept for riders created before applications; mirrors whatsappNumber. */
  phone?: string;
  whatsappNumber?: string;
  state?: string;
  vehicleType?: "bike" | "car" | "van" | "bus";
  plateNumber?: string;
  /** Payout account, added after registration. */
  bank?: PayoutBankAccount;
  /** Riders saved before applications existed have no status and count as approved. */
  status?: RiderStatus;
  createdAt?: string;
  updatedAt?: string;
}

/** A collection officer for one state. Approved by the admin; works only that state's centre. */
export interface CollectionOfficer {
  /** Live selfie taken at application (private frames). */
  selfie?: SelfieRecord;
  id: string;
  email: string;
  name: string;
  /** Phone number for calls. */
  phone?: string;
  whatsappNumber: string;
  /** The one state this officer works. Enforced on the server from this record, never from the client. */
  state: string;
  status: RiderStatus;
  createdAt?: string;
  updatedAt?: string;
}

export interface Handover {
  bucketDate: string;
  destinationState: string;
  /** Bus or transport company that brought the bucket to the destination state. */
  company: string;
  waybillNumber?: string;
  handedAt: string;
  /** Set when a rider in the destination state accepts the package. First rider wins. */
  riderId?: string;
  riderName?: string;
  riderPhone?: string;
  acceptedAt?: string;
}

/** A rider’s claim on a same-state package, to collect from the seller’s shop. */
export interface ShopPickup {
  riderId: string;
  riderName: string;
  riderPhone: string;
  acceptedAt: string;
  pickedUpAt?: string;
}

export interface CarrierInfo {
  riderName?: string;
  riderPhone?: string;
  courierName?: string;
  waybillNumber?: string;
}

export interface OrderCustomer {
  fullName: string;
  phone: string;
  email?: string;
}

export interface OrderItem {
  /** Seller who owns this item. Absent for items sold by the store itself. */
  sellerId?: string;
  productId: string;
  slug: string;
  name: string;
  imageUrl: string;
  sku: string;
  size: string;
  color: string;
  unitPriceKobo: number;
  quantity: number;
}

export interface Order {
  id: string;
  orderCode: string;
  /** Firebase user ID of the buyer when they were signed in at checkout. */
  userId?: string;
  customer: OrderCustomer;
  fulfillmentType: FulfillmentType;
  /** Legacy orders only (Enugu Metro / Interstate). */
  deliveryZone?: DeliveryZone;
  /** Nigerian state id the order is delivered to. The fee comes from that state's collection centre. */
  deliveryState?: string;
  /** True when every item is sold from the delivery state. Decides the delivery path and payment options. */
  sameStateDelivery?: boolean;
  deliveryAddress?: string;
  /** Note the buyer typed for the rider (gate code, bus park, call before arrival). Seen by the rider and admin. */
  deliveryNote?: string;
  items: OrderItem[];
  subtotalKobo: number;
  deliveryFeeKobo: number;
  totalKobo: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paystackReference?: string;
  trackingStatus: TrackingStatus;
  currentLocation: string;
  carrierInfo?: CarrierInfo;
  estimatedDelivery?: string;
  trackingHistory: TrackingEvent[];
  /** Every seller with an item in this order. Used to find a seller's orders. */
  sellerIds?: string[];
  /** Each seller's own delivery progress, keyed by seller ID. */
  sellerDeliveries?: Record<string, SellerDelivery>;
  /** Seller ID -> delivery day (YYYY-MM-DD) the package left on, once dispatched from the collection centre. */
  dispatchedBuckets?: Record<string, string>;
  /** Seller ID -> the rider and transport company the bucket was handed to at the collection centre. */
  handovers?: Record<string, Handover>;
  /** Seller ID -> time the package went out for delivery to the buyer. */
  outForDelivery?: Record<string, string>;
  /** Same-state orders: seller ID -> the rider who accepted the pickup at the shop. */
  shopPickups?: Record<string, ShopPickup>;
  /** Seller business names, keyed by seller ID. Added only when a customer looks up an order; never stored. */
  sellerNames?: Record<string, string>;
  /** Seller state names, keyed by seller ID. Added only on lookup, never stored. Used to show where each shop is. */
  sellerLocations?: Record<string, string>;
  /** When every seller in the order has marked their part delivered. Starts the 3-day window. */
  deliveredAt?: string;
  /** When payment was confirmed. Starts the 48-hour delivery deadline. */
  paidAt?: string;
  /** Refunds owed to the customer for cancelled seller items. */
  refunds?: OrderRefund[];
  /** When the order was closed for payouts, and how. */
  completedAt?: string;
  completedBy?: "customer" | "auto";
  /** What each seller is owed for this order. Set when the order completes. */
  sellerSettlements?: Record<string, SellerSettlement>;
  createdAt: string;
  updatedAt: string;
}

export type SellerDeliveryStatus =
  | "awaiting_packing"
  | "packed"
  | "dispatched"
  | "out_for_delivery"
  | "delivered"
  /** The seller has taken their items to a collection centre (seller marks this). */
  | "at_collection_centre"
  /** OgoBest has checked in the goods at the collection centre (admin marks this). */
  | "collected"
  /** The seller missed the delivery deadline. Their items were cancelled. */
  | "cancelled";

export interface SellerDeliveryEvent {
  status: SellerDeliveryStatus;
  note?: string;
  timestamp: string;
}

export interface SellerSettlement {
  /** Sum of this seller's items, in kobo. */
  grossKobo: number;
  commissionPercent: number;
  commissionKobo: number;
  /** What the seller is paid: gross minus commission. */
  netKobo: number;
  /** "ready_for_payout" until the automatic payout starts; then processing, paid or failed. */
  status: "ready_for_payout" | "processing" | "paid" | "failed";
  readyAt: string;
}

export type OrderRefundStatus =
  | "awaiting_bank_details"
  | "pending_admin_approval"
  | "approved"
  | "refunded"
  | "rejected";

export interface OrderRefund {
  id: string;
  sellerId: string;
  /** Value of the cancelled items, in kobo. */
  amountKobo: number;
  status: OrderRefundStatus;
  /** Account the customer gave for the refund. Verified with Paystack. */
  customerBank?: {
    bankCode: string;
    bankName: string;
    accountNumber: string;
    accountName: string;
  };
  reason: string;
  createdAt: string;
  updatedAt: string;
}

export interface SellerDelivery {
  status: SellerDeliveryStatus;
  history: SellerDeliveryEvent[];
  updatedAt: string;
  /** Delivery day (YYYY-MM-DD, Lagos) this package was collected for. */
  bucketDate?: string;
}

export interface BankTransferDetails {
  bankName: string;
  accountName: string;
  accountNumber: string;
}

export interface StoreSettings {
  storeName: string;
  whatsappNumber: string;
  enuguDeliveryFeeKobo: number;
  interstateDeliveryFeeKobo: number;
  bankTransfer: BankTransferDetails;
  announcementBanner?: string;
  isStoreOpen: boolean;
}

export type SellerStatus = "pending" | "approved" | "rejected" | "suspended";

export interface SellerBankAccount {
  bankCode: string;
  bankName: string;
  accountNumber: string;
  /** Name Paystack returned for this account. Shown to the admin for checking. */
  accountName: string;
}

/** A verified payout account for a seller or rider. Older records may not have the Paystack fields yet. */
export interface PayoutBankAccount extends SellerBankAccount {
  /** Paystack transfer recipient, used for every payout to this account. */
  recipientCode?: string;
  verifiedAt?: string;
  /** When this account was last set or changed. Payouts wait 24 hours after it. */
  changedAt?: string;
}

export interface Seller {
  /** Live selfie taken at application (private frames). */
  selfie?: SelfieRecord;
  /** Firebase Auth UID of the seller. Also the document ID. */
  id: string;
  email: string;
  businessName: string;
  businessAddress: string;
  /** Nigerian state id where the seller is based. Set at registration; only admin can change it. */
  state?: string;
  /** The owner's full name. Set at registration. */
  ownerName?: string;
  /** Phone number for calls. Set at registration. */
  phone?: string;
  /** WhatsApp number the seller can be reached on for collection. Set at registration. */
  whatsappNumber?: string;
  bank: PayoutBankAccount;
  shopFrontImage: ProductImage;
  status: SellerStatus;
  /** Commission the platform keeps from each sale, as a percentage. */
  commissionPercent: number;
  /** The seller agreement version the seller ticked when applying. */
  agreement?: { version: string; acceptedAt: string };
  createdAt: string;
  updatedAt: string;
}
