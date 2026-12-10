import { NextResponse } from "next/server";
import { cancelOverdueSellerItems } from "@/lib/sellers/delivery-deadline";
import { completeDueOrders } from "@/lib/sellers/order-completion";

export const dynamic = "force-dynamic";

/**
 * Daily job (scheduled in vercel.json). Vercel sends `Authorization: Bearer <CRON_SECRET>`.
 * 1. Cancels sellers who missed the 48-hour delivery deadline and opens refunds.
 * 2. Closes orders whose 3-day confirmation window has ended.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "CRON_SECRET is not set." }, { status: 503 });
  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const cancelled = await cancelOverdueSellerItems();
  const completed = await completeDueOrders();
  return NextResponse.json({ cancelled, completed });
}
