"use client";

import Link from "next/link";
import { useEffect } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import { useCartStore } from "@/lib/store/cart-store";

interface PaymentCompleteClientProps {
  orderCode: string;
  failed: boolean;
}

/** Shown after Paystack sends the buyer back. The cart is cleared only on success. */
export function PaymentCompleteClient({ orderCode, failed }: PaymentCompleteClientProps) {
  const clearCart = useCartStore((state) => state.clearCart);

  useEffect(() => {
    if (orderCode && !failed) clearCart();
  }, [orderCode, failed, clearCart]);

  const success = Boolean(orderCode) && !failed;

  return (
    <main className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center px-4 py-16 text-center">
      {success ? (
        <CheckCircle2 className="h-12 w-12 text-emerald-600" />
      ) : (
        <XCircle className="h-12 w-12 text-red-600" />
      )}
      <h1 className="mt-4 font-sans text-2xl font-extrabold text-[#111111]">
        {success ? "Payment received" : "Payment not completed"}
      </h1>
      <p className="mt-2 text-sm text-[#5D5952]">
        {success ? (
          <>
            Thank you. Your order code is{" "}
            <span className="font-mono font-semibold text-[#111111]">{orderCode}</span>. Keep it
            with your phone number to track your order.
          </>
        ) : (
          "Your payment was not completed and the items were released back to stock. You can try again from checkout."
        )}
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        {success ? (
          <Link href="/track" className="rounded-full bg-[#111111] px-6 py-2.5 text-xs font-semibold text-white">
            Track my order
          </Link>
        ) : (
          <Link href="/checkout" className="rounded-full bg-[#111111] px-6 py-2.5 text-xs font-semibold text-white">
            Back to checkout
          </Link>
        )}
        <Link href="/shop" className="rounded-full border border-[#DED9D0] px-6 py-2.5 text-xs font-semibold text-[#111111]">
          Continue shopping
        </Link>
      </div>
    </main>
  );
}
