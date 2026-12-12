"use client";

import Image from "next/image";
import Link from "next/link";
import { Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import {
  selectCartSubtotalKobo,
  useCartStore,
} from "@/lib/store/cart-store";
import { formatNaira } from "@/lib/utils/currency";
import { stateName } from "@/lib/constants/nigeria-states";
import { useAccountStore } from "@/lib/store/account-store";
import { previewDeliveryFeeKobo, useDeliveryTable } from "@/lib/collection/client";

export function CartDrawer() {
  const isDrawerOpen = useCartStore((state) => state.isDrawerOpen);
  const closeDrawer = useCartStore((state) => state.closeDrawer);
  const items = useCartStore((state) => state.items);
  const updateQuantity = useCartStore((state) => state.updateQuantity);
  const removeItem = useCartStore((state) => state.removeItem);
  const subtotalKobo = useCartStore(selectCartSubtotalKobo);
  const savedStateId = useAccountStore((s) => s.profile?.state ?? "");
  const deliveryTable = useDeliveryTable();
  const deliveryFeeKobo = previewDeliveryFeeKobo(
    deliveryTable,
    savedStateId,
    items.map((item) => item.originState),
  );

  if (!isDrawerOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping bag"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-[1px]"
        onClick={closeDrawer}
      />

      {/* Panel */}
      <aside className="relative z-10 flex h-full w-full max-w-md flex-col bg-surface shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#ECE8E1] px-6 py-4">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-4 w-4 text-ink" />
            <h2 className="text-sm font-bold tracking-wider uppercase text-ink">
              Your Bag ({items.reduce((sum, item) => sum + item.quantity, 0)})
            </h2>
          </div>
          <button
            type="button"
            onClick={closeDrawer}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-ink-muted hover:bg-surface-muted hover:text-ink"
            aria-label="Close bag"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-surface-muted text-ink-muted">
                <ShoppingBag className="h-6 w-6" />
              </div>
              <p className="mt-4 text-sm font-semibold text-ink">
                Your bag is empty
              </p>
              <p className="mt-1 max-w-xs text-xs text-ink-muted">
                Explore our Women&apos;s Wear, Men&apos;s Wear, Shoes, Bags, and
                Accessories collections.
              </p>
              <Link
                href="/shop"
                onClick={closeDrawer}
                className="mt-6 inline-flex items-center rounded-[4px] bg-ink px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#2A2A2A]"
              >
                Shop Collection
              </Link>
            </div>
          ) : (
            <ul className="space-y-4">
              {items.map((item) => (
                <li
                  key={item.sku}
                  className="flex gap-4 border-b border-[#ECE8E1] pb-4 last:border-b-0"
                >
                  <div className="relative h-24 w-20 shrink-0 overflow-hidden rounded-lg bg-[#EFEDE8]">
                    <Image
                      src={item.imageUrl}
                      alt={item.name}
                      fill
                      sizes="80px"
                      className="object-cover"
                    />
                  </div>

                  <div className="flex flex-1 flex-col justify-between">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <Link
                          href={`/shop/product/${item.slug}`}
                          onClick={closeDrawer}
                          className="text-sm font-semibold text-ink hover:underline"
                        >
                          {item.name}
                        </Link>
                        <div className="mt-1 flex items-center gap-2 text-xs text-ink-muted">
                          <span className="inline-flex items-center gap-1">
                            <span
                              className="inline-block h-2.5 w-2.5 rounded-full border border-black/15"
                              style={{ backgroundColor: item.colorHex }}
                            />
                            {item.color}
                          </span>
                          <span>·</span>
                          <span>Size {item.size}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeItem(item.sku)}
                        className="text-ink-muted transition hover:text-ink"
                        aria-label={`Remove ${item.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mt-3 flex items-center justify-between">
                      <div className="inline-flex items-center rounded border border-border-subtle">
                        <button
                          type="button"
                          onClick={() =>
                            updateQuantity(item.sku, item.quantity - 1)
                          }
                          className="flex h-7 w-7 items-center justify-center text-ink hover:bg-surface-muted"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="w-7 text-center text-xs font-medium text-ink">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateQuantity(item.sku, item.quantity + 1)
                          }
                          disabled={item.quantity >= item.maxStock}
                          className="flex h-7 w-7 items-center justify-center text-ink hover:bg-surface-muted disabled:opacity-40"
                          aria-label="Increase quantity"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>

                      <span className="text-sm font-semibold text-ink">
                        {formatNaira(item.unitPriceKobo * item.quantity)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t border-[#ECE8E1] bg-canvas px-6 py-5">
            <div className="flex items-center justify-between text-sm">
              <span className="text-ink-muted">Subtotal</span>
              <span className="text-base font-bold text-ink">
                {formatNaira(subtotalKobo)}
              </span>
            </div>
            {savedStateId && deliveryFeeKobo != null ? (
              <p className="mt-1 text-xs text-ink-muted">
                Delivery to {stateName(savedStateId)}: {formatNaira(deliveryFeeKobo)}. In-store pickup is free.
                Final total confirmed at checkout.
              </p>
            ) : (
              <p className="mt-1 text-xs text-ink-muted">
                Delivery fee or free pickup selected at checkout.
              </p>
            )}
            <div className="mt-4 flex flex-col gap-2">
              <Link
                href="/checkout"
                onClick={closeDrawer}
                className="flex w-full items-center justify-center rounded-[4px] bg-ink py-3 text-xs font-semibold tracking-wide text-white transition hover:bg-[#2A2A2A]"
              >
                Proceed to Checkout
              </Link>
              <button
                type="button"
                onClick={closeDrawer}
                className="w-full py-2 text-xs font-medium text-ink-muted hover:text-ink"
              >
                Continue Shopping
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
