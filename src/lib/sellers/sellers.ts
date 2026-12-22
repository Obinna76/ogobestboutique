import "server-only";
import { assertSelfieForApproval } from "@/lib/business/selfie-server";
import { getAdminDb } from "@/lib/firebase/admin";
import { SELLER_AGREEMENT_VERSION } from "@/lib/sellers/agreement";
import type { SellerApplicationInput, SellerProfileInput, SellerShopPhotoInput } from "@/lib/sellers/schema";
import type { Seller, SellerStatus } from "@/types/store";
import { toTitleCase } from "@/lib/utils/account-name";
import type { SelfieRecord } from "@/lib/business/selfie-schema";

export const SELLERS_COLLECTION = "sellers";

/** Platform commission on each sale, in percent. Set by the store owner. */
export const SELLER_COMMISSION_PERCENT = 5;

function requireDb() {
  const db = getAdminDb();
  if (!db) throw new Error("Firebase is not configured.");
  return db;
}

export async function getSellerById(sellerId: string): Promise<Seller | null> {
  const snapshot = await requireDb().collection(SELLERS_COLLECTION).doc(sellerId).get();
  if (!snapshot.exists) return null;
  return { ...(snapshot.data() as Omit<Seller, "id">), id: snapshot.id };
}

export async function createSellerApplication(input: {
  sellerId: string;
  email: string;
  application: SellerApplicationInput;
  resolvedAccountName: string;
  /** Paystack transfer recipient for the account. Without it, payouts cannot be sent. */
  recipientCode: string;
  selfie: SelfieRecord;
}): Promise<Seller> {
  const now = new Date().toISOString();
  const seller: Seller = {
    id: input.sellerId,
    email: input.email,
    businessName: input.application.businessName,
    businessAddress: input.application.businessAddress,
    state: input.application.state,
    ownerName: toTitleCase(input.resolvedAccountName),
    phone: input.application.phone,
    whatsappNumber: input.application.whatsappNumber,
    bank: {
      bankCode: input.application.bankCode,
      bankName: input.application.bankName,
      accountNumber: input.application.accountNumber,
      accountName: input.resolvedAccountName,
      recipientCode: input.recipientCode,
    },
    shopFrontImage: {
      publicId: input.application.shopFrontImage.publicId,
      url: input.application.shopFrontImage.url,
      alt: input.application.shopFrontImage.alt,
    },
    status: "pending",
    selfie: input.selfie,
    commissionPercent: SELLER_COMMISSION_PERCENT,
    agreement: { version: SELLER_AGREEMENT_VERSION, acceptedAt: now },
    createdAt: now,
    updatedAt: now,
  };
  await requireDb().collection(SELLERS_COLLECTION).doc(input.sellerId).create(seller);
  return seller;
}

/** A seller updates their own business name, address and WhatsApp number. */
export async function updateSellerProfile(
  sellerId: string,
  input: Partial<SellerProfileInput & SellerShopPhotoInput>,
): Promise<Seller | null> {
  const ref = requireDb().collection(SELLERS_COLLECTION).doc(sellerId);
  const snapshot = await ref.get();
  if (!snapshot.exists) return null;
  const changes = Object.fromEntries(Object.entries(input).filter(([, value]) => value !== undefined));
  await ref.update({ ...changes, updatedAt: new Date().toISOString() });
  return getSellerById(sellerId);
}

export async function listSellers(): Promise<Seller[]> {
  const snapshot = await requireDb().collection(SELLERS_COLLECTION).get();
  return snapshot.docs
    .map((doc) => ({ ...(doc.data() as Omit<Seller, "id">), id: doc.id }) as Seller)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function setSellerStatus(sellerId: string, status: SellerStatus): Promise<Seller | null> {
  const ref = requireDb().collection(SELLERS_COLLECTION).doc(sellerId);
  const snapshot = await ref.get();
  if (!snapshot.exists) return null;
  if (status === "approved") assertSelfieForApproval(snapshot.data() ?? {});
  await ref.update({ status, updatedAt: new Date().toISOString() });
  return { ...(snapshot.data() as Omit<Seller, "id">), id: sellerId, status };
}

/**
 * Admin changes a seller's state. Their products are sold from that state, so their
 * product records are updated in the same change (Firestore batches of 450).
 */
export async function setSellerState(sellerId: string, state: string): Promise<Seller | null> {
  const db = requireDb();
  const ref = db.collection(SELLERS_COLLECTION).doc(sellerId);
  const snapshot = await ref.get();
  if (!snapshot.exists) return null;

  const now = new Date().toISOString();
  await ref.update({ state, updatedAt: now });

  const products = await db.collection("products").where("sellerId", "==", sellerId).get();
  for (let i = 0; i < products.docs.length; i += 450) {
    const batch = db.batch();
    products.docs.slice(i, i + 450).forEach((doc) => batch.update(doc.ref, { state, updatedAt: now }));
    await batch.commit();
  }

  return { ...(snapshot.data() as Omit<Seller, "id">), id: sellerId, state };
}
