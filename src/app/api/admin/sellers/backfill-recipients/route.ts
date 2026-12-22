import { NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/firebase/require-admin";
import { getAdminDb } from "@/lib/firebase/admin";
import { createTransferRecipient } from "@/lib/paystack/client";
import { listSellers, SELLERS_COLLECTION } from "@/lib/sellers/sellers";
import { processPayout } from "@/lib/payouts/payouts";

export const dynamic = "force-dynamic";

/**
 * Admin: gives sellers who registered before the fix a Paystack recipient, then sends their
 * waiting payouts. Without `?apply=1` it only lists what would change and touches nothing.
 */
export async function POST(request: Request) {
  const check = await verifyAdminRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });

  const apply = new URL(request.url).searchParams.get("apply") === "1";
  const db = getAdminDb();
  if (!db) return NextResponse.json({ error: "Firebase is not configured." }, { status: 503 });

  const sellers = await listSellers();
  const missing = sellers.filter((s) => s.bank?.accountNumber && s.bank?.bankCode && !s.bank?.recipientCode);

  if (!apply) {
    return NextResponse.json({
      dryRun: true,
      sellers: missing.map((s) => ({ id: s.id, businessName: s.businessName, status: s.status })),
      message: "Nothing was changed. Call again with ?apply=1 to create the recipients and send waiting payouts.",
    });
  }

  const results: Array<{ id: string; businessName: string; ok: boolean; error?: string; payoutsSent?: number }> = [];
  for (const seller of missing) {
    try {
      const recipientCode = await createTransferRecipient({
        accountName: seller.bank.accountName,
        accountNumber: seller.bank.accountNumber,
        bankCode: seller.bank.bankCode,
      });
      await db
        .collection(SELLERS_COLLECTION)
        .doc(seller.id)
        .update({ "bank.recipientCode": recipientCode, updatedAt: new Date().toISOString() });

      const waiting = await db.collection("payouts").where("payeeId", "==", seller.id).where("status", "==", "no_bank").get();
      let sent = 0;
      for (const doc of waiting.docs) {
        const status = await processPayout(doc.id);
        if (status === "processing" || status === "paid") sent += 1;
      }
      results.push({ id: seller.id, businessName: seller.businessName, ok: true, payoutsSent: sent });
    } catch (error) {
      console.error("[backfill-recipient]", seller.id, error);
      results.push({
        id: seller.id,
        businessName: seller.businessName,
        ok: false,
        error: error instanceof Error ? error.message : "Failed",
      });
    }
  }
  return NextResponse.json({ dryRun: false, results });
}
