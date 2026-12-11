import "server-only";
import { getAdminDb } from "@/lib/firebase/admin";
import { SELLER_AGREEMENT_VERSION } from "@/lib/sellers/agreement";
import type { SellerApplicationInput } from "@/lib/sellers/schema";
import type { Seller, SellerStatus } from "@/types/store";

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
}): Promise<Seller> {
  const now = new Date().toISOString();
  const seller: Seller = {
    id: input.sellerId,
    email: input.email,
    businessName: input.application.businessName,
    businessAddress: input.application.businessAddress,
    bank: {
      bankCode: input.application.bankCode,
      bankName: input.application.bankName,
      accountNumber: input.application.accountNumber,
      accountName: input.resolvedAccountName,
    },
    shopFrontImage: {
      publicId: input.application.shopFrontImage.publicId,
      url: input.application.shopFrontImage.url,
      alt: input.application.shopFrontImage.alt,
    },
    status: "pending",
    commissionPercent: SELLER_COMMISSION_PERCENT,
    agreement: { version: SELLER_AGREEMENT_VERSION, acceptedAt: now },
    createdAt: now,
    updatedAt: now,
  };
  await requireDb().collection(SELLERS_COLLECTION).doc(input.sellerId).create(seller);
  return seller;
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
  await ref.update({ status, updatedAt: new Date().toISOString() });
  return { ...(snapshot.data() as Omit<Seller, "id">), id: sellerId, status };
}
