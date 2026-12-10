import "server-only";
import { getAdminDb } from "@/lib/firebase/admin";
import { findOrderByCodeAndPhone } from "@/lib/checkout/lookup-order";
import { resolveBankAccount } from "@/lib/paystack/client";
import type { Order, OrderRefund } from "@/types/store";

export class RefundError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

function requireDb() {
  const db = getAdminDb();
  if (!db) throw new RefundError("Firebase is not configured.", 503);
  return db;
}

/** Customer gives the bank account for a refund. The account is verified with Paystack first. */
export async function submitRefundBankDetails(input: {
  orderCode: string;
  phone: string;
  refundId: string;
  bankCode: string;
  bankName: string;
  accountNumber: string;
}): Promise<OrderRefund> {
  const found = await findOrderByCodeAndPhone(input.orderCode, input.phone);
  if (!found) throw new RefundError("Order not found.", 404);

  let accountName: string;
  try {
    accountName = (await resolveBankAccount(input.accountNumber, input.bankCode)).accountName;
  } catch {
    throw new RefundError("We could not verify this bank account. Check the bank and account number.", 400);
  }

  const ref = requireDb().collection("orders").doc(found.id);
  return requireDb().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const order = { ...(snap.data() as Omit<Order, "id">), id: snap.id } as Order;
    const refund = order.refunds?.find((r) => r.id === input.refundId);
    if (!refund) throw new RefundError("Refund not found.", 404);
    if (refund.status !== "awaiting_bank_details") {
      throw new RefundError("Bank details for this refund have already been sent.", 409);
    }

    const now = new Date().toISOString();
    const updated: OrderRefund = {
      ...refund,
      status: "pending_admin_approval",
      customerBank: {
        bankCode: input.bankCode,
        bankName: input.bankName,
        accountNumber: input.accountNumber,
        accountName,
      },
      updatedAt: now,
    };
    const refunds = (order.refunds ?? []).map((r) => (r.id === refund.id ? updated : r));
    tx.update(ref, { refunds, updatedAt: now });
    return updated;
  });
}

export type RefundAction = "approve" | "reject" | "mark_refunded";

const NEXT_STATUS: Record<RefundAction, { from: OrderRefund["status"]; to: OrderRefund["status"] }> = {
  approve: { from: "pending_admin_approval", to: "approved" },
  reject: { from: "pending_admin_approval", to: "rejected" },
  mark_refunded: { from: "approved", to: "refunded" },
};

/**
 * Admin decision on a refund. The admin sends the money to the customer's account
 * by hand, then marks it refunded here.
 */
export async function applyRefundAction(orderId: string, refundId: string, action: RefundAction): Promise<OrderRefund> {
  const ref = requireDb().collection("orders").doc(orderId);
  return requireDb().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new RefundError("Order not found.", 404);
    const order = { ...(snap.data() as Omit<Order, "id">), id: snap.id } as Order;
    const refund = order.refunds?.find((r) => r.id === refundId);
    if (!refund) throw new RefundError("Refund not found.", 404);

    const rule = NEXT_STATUS[action];
    if (refund.status !== rule.from) throw new RefundError("This refund cannot be changed that way.", 409);
    if (action === "approve" && !refund.customerBank) {
      throw new RefundError("The customer has not given bank details yet.", 409);
    }

    const now = new Date().toISOString();
    const updated: OrderRefund = { ...refund, status: rule.to, updatedAt: now };
    const refunds = (order.refunds ?? []).map((r) => (r.id === refundId ? updated : r));
    tx.update(ref, { refunds, updatedAt: now });
    return updated;
  });
}
