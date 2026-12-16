"use client";

import Image from "next/image";
import { saveDeliveryAddress } from "@/lib/firebase/account";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  Accessibility,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  MapPin,
  MessageCircle,
  Package,
  ShieldCheck,
  ShoppingBag,
  Truck,
} from "lucide-react";
import { getClientAuth } from "@/lib/firebase/client";
import { useAccountStore } from "@/lib/store/account-store";
import { STORE_INFO } from "@/lib/constants/store";
import { useBankTransferDetails } from "@/lib/data/bank-transfer-client";
import { NIGERIAN_STATES, stateName } from "@/lib/constants/nigeria-states";
import { previewDeliveryFeeKobo, useDeliveryTable } from "@/lib/collection/client";
import {
  selectCartSubtotalKobo,
  useCartStore,
} from "@/lib/store/cart-store";
import { formatNaira } from "@/lib/utils/currency";
import { buildTransferProofWhatsAppUrl } from "@/lib/utils/whatsapp";
import {
  checkoutFormSchema,
  type CheckoutFormValues,
} from "@/lib/validation/checkout";
import type { FulfillmentType, Order, PaymentMethod } from "@/types/store";

/** Keeps the chosen payment option valid for the fulfilment type and whether the delivery is same-state. */
function resolvePaymentMethod(
  method: PaymentMethod,
  fulfillmentType: FulfillmentType,
  sameStateDelivery: boolean,
): PaymentMethod {
  if (fulfillmentType === "pickup") return method === "pay_on_delivery" ? "paystack" : method;
  if (method === "pay_on_pickup") return "paystack";
  // Pay on Delivery is the only option that needs a same-state delivery.
  if (method === "pay_on_delivery" && !sameStateDelivery) return "paystack";
  return method;
}

const emptySubscribe = () => () => {};
function useIsClient(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
}


/**
 * The buyer's checkout draft and last confirmation, kept in session storage so a reload does not lose them.
 * Session storage is per tab and is cleared when the tab closes.
 */
const CHECKOUT_STORAGE_KEY = "ogobest-checkout";

interface CheckoutDraft {
  fullName: string;
  phone: string;
  email: string;
  fulfillmentType: FulfillmentType;
  chosenState: string;
  addressDraft: string;
  addressEdited: boolean;
  deliveryNote: string;
  paymentMethod: PaymentMethod;
}

interface CheckoutSaved {
  draft?: CheckoutDraft;
  order?: Order;
}

function readSaved(): CheckoutSaved {
  try {
    const raw = sessionStorage.getItem(CHECKOUT_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as CheckoutSaved) : {};
  } catch {
    return {};
  }
}

function writeSaved(value: CheckoutSaved) {
  try {
    sessionStorage.setItem(CHECKOUT_STORAGE_KEY, JSON.stringify(value));
  } catch {
    // Storage can be full or blocked. The checkout still works without it.
  }
}

export function CheckoutClient() {
  const isClient = useIsClient();
  const items = useCartStore((state) => state.items);
  const subtotalKobo = useCartStore(selectCartSubtotalKobo);
  const clearCart = useCartStore((state) => state.clearCart);

  // Signed-in customers' saved details show as placeholders and are used when the field is left empty.
  const isSignedIn = useAccountStore((s) => s.status === "signed_in");
  const accountUser = useAccountStore((s) => s.user);
  const accountProfile = useAccountStore((s) => s.profile);
  const savedName = accountProfile?.name || accountUser?.displayName || "";
  const savedPhone = accountProfile?.phone || "";
  const savedEmail = accountProfile?.email || accountUser?.email || "";
  const savedAddress = isSignedIn ? accountProfile?.address || "" : "";

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [fulfillmentType, setFulfillmentType] =
    useState<FulfillmentType>("delivery");
  // Delivery state: starts from the customer's saved state, which they can change for this order.
  const [chosenState, setChosenState] = useState("");
  const deliveryTable = useDeliveryTable();
  const bankDetails = useBankTransferDetails();
  const deliveryState = chosenState || accountProfile?.state || "";
  // The address starts as the saved one and stays editable for this order. Typing replaces it.
  const [addressDraft, setAddressDraft] = useState("");
  const [addressEdited, setAddressEdited] = useState(false);
  const deliveryAddress = addressEdited ? addressDraft : savedAddress;
  const addressChangedFromSaved = addressEdited && isSignedIn && addressDraft.trim() !== savedAddress.trim();
  const [deliveryNote, setDeliveryNote] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("paystack");
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<keyof CheckoutFormValues, string>>
  >({});
  const [submittedOrder, setSubmittedOrder] = useState<Order | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Restore the draft and last confirmation after mount, so server and browser render the same HTML.
  const restoredRef = useRef(false);
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      const saved = readSaved();
      if (saved.draft) {
        const d = saved.draft;
        setFullName(d.fullName);
        setPhone(d.phone);
        setEmail(d.email);
        setFulfillmentType(d.fulfillmentType);
        setChosenState(d.chosenState);
        setAddressDraft(d.addressDraft);
        setAddressEdited(d.addressEdited);
        setDeliveryNote(d.deliveryNote);
        setPaymentMethod(d.paymentMethod);
      }
      if (saved.order) setSubmittedOrder(saved.order);
      restoredRef.current = true;
    });
    return () => {
      active = false;
    };
  }, []);

  // Save the draft as the buyer types. Nothing is saved before the restore above has run.
  useEffect(() => {
    if (!restoredRef.current) return;
    writeSaved({
      ...readSaved(),
      draft: {
        fullName,
        phone,
        email,
        fulfillmentType,
        chosenState,
        addressDraft,
        addressEdited,
        deliveryNote,
        paymentMethod,
      },
    });
  }, [fullName, phone, email, fulfillmentType, chosenState, addressDraft, addressEdited, deliveryNote, paymentMethod]);

  // Same-state means every item is sold from the delivery state. Only then can the buyer pay on delivery.
  const sameStateDelivery =
    fulfillmentType === "delivery" &&
    items.length > 0 &&
    deliveryState !== "" &&
    items.every((item) => item.originState !== undefined && item.originState === deliveryState);
  // Pay on Delivery is forced back to Paystack for deliveries to another state.
  const activePaymentMethod = resolvePaymentMethod(paymentMethod, fulfillmentType, sameStateDelivery);

  // Same-state fee only when every item is sold from the delivery state. The server sets the final fee.
  const deliveryFeeKobo =
    fulfillmentType === "pickup"
      ? 0
      : (previewDeliveryFeeKobo(
          deliveryTable,
          deliveryState,
          items.map((item) => item.originState),
        ) ?? 0);
  const totalKobo = subtotalKobo + deliveryFeeKobo;

  function handleFulfillmentChange(nextType: FulfillmentType) {
    setFulfillmentType(nextType);
    if (nextType === "delivery" && paymentMethod === "pay_on_pickup") {
      setPaymentMethod("paystack");
    }
    setFieldErrors((prev) => ({ ...prev, paymentMethod: undefined }));
  }

  function handleCopy(value: string, key: string) {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    }
  }

  async function handlePlaceOrder(event: React.FormEvent) {
    event.preventDefault();
    if (items.length === 0 || isSubmitting) return;

    // Empty contact fields fall back to the signed-in customer's saved details.
    const parsed = checkoutFormSchema.safeParse({
      fullName: fullName.trim() || (isSignedIn ? savedName : ""),
      phone: phone.trim() || (isSignedIn ? savedPhone : ""),
      email: email.trim() || (isSignedIn ? savedEmail : ""),
      fulfillmentType,
      deliveryState,
      deliveryAddress: deliveryAddress.trim(),
      deliveryNote,
      paymentMethod: activePaymentMethod,
    });

    if (!parsed.success) {
      const nextErrors: Partial<Record<keyof CheckoutFormValues, string>> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof CheckoutFormValues | undefined;
        if (key && !nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setSubmitError(null);
    setIsSubmitting(true);
    try {
      // The server re-prices the cart and checks stock; client totals are not trusted.
      // Send the Firebase token when signed in so the order is saved to their account.
      const currentUser = getClientAuth().currentUser;
      const token = currentUser ? await currentUser.getIdToken() : null;
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          form: parsed.data,
          items: items.map((item) => ({
            productId: item.productId,
            sku: item.sku,
            quantity: item.quantity,
          })),
        }),
      });
      const data = (await response.json()) as { order?: Order; approveUrl?: string; error?: string };
      if (!response.ok || !data.order) {
        setSubmitError(data.error ?? "We could not place your order. Please try again.");
        return;
      }
      if (data.approveUrl) {
        // Paystack: send the buyer to the hosted payment page. The cart is cleared after they return.
        window.location.assign(data.approveUrl);
        return;
      }
      clearCart();
      setSubmittedOrder(data.order);
      // Keep the confirmation for a reload. This replaces the saved draft, which is no longer needed.
      writeSaved({ order: data.order });
      // A changed address is remembered on the account for next time. A failure here never blocks the order.
      if (addressChangedFromSaved && accountUser) {
        saveDeliveryAddress(accountUser.uid, addressDraft).catch(() => undefined);
      }
    } catch {
      setSubmitError("Network error. Check your connection and try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  // Confirmation View. Shown only while the cart is empty, so a later new order starts with the form.
  if (submittedOrder && items.length === 0) {
    const transferWhatsAppUrl = buildTransferProofWhatsAppUrl({
      orderCode: submittedOrder.orderCode,
      totalKobo: submittedOrder.totalKobo,
      customerName: submittedOrder.customer.fullName,
    });

    return (
      <main className="bg-surface">
        <section className="border-b border-[#ECE8E1] bg-[#F7F5F2] py-10">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-10">
            <div className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-emerald-700 shadow-xs">
              <CheckCircle2 className="h-4 w-4" />
              Order Placed Successfully
            </div>
            <h1 className="mt-4 font-sans text-3xl font-extrabold tracking-tight text-[#111111] sm:text-4xl">
              Thank You, {submittedOrder.customer.fullName}
            </h1>
            <p className="mt-2 text-sm text-[#5D5952]">
              Save your Order Code below together with your phone number (
              <span className="font-medium text-[#111111]">
                {submittedOrder.customer.phone}
              </span>
              ) to track your order and delivery status.
            </p>
          </div>
        </section>

        <section className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-10">
          <div className="space-y-6">
            {/* Order Code Banner */}
            <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#ECE8E1] bg-[#F7F5F2] p-6 sm:flex-row sm:items-center">
              <div>
                <p className="text-[11px] font-semibold tracking-[0.2em] text-[#6E6A63] uppercase">
                  ORDER REFERENCE
                </p>
                <p className="mt-1 font-mono text-2xl font-bold text-[#111111]">
                  {submittedOrder.orderCode}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  handleCopy(submittedOrder.orderCode, "orderCode")
                }
                className="inline-flex items-center gap-2 self-start rounded-full border border-[#DED9D0] bg-white px-4 py-2 text-xs font-semibold text-[#111111] transition hover:border-[#111111] sm:self-auto"
              >
                {copiedKey === "orderCode" ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-700" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy Code
                  </>
                )}
              </button>
            </div>

            {/* Payment Method Specific Next Steps */}
            {submittedOrder.paymentMethod === "bank_transfer" && (
              <div className="rounded-2xl border border-[#ECE8E1] bg-surface p-6">
                <h2 className="font-sans text-lg font-bold text-[#111111]">
                  Complete Your Bank Transfer
                </h2>
                <p className="mt-1 text-xs text-[#5D5952] sm:text-sm">
                  Transfer{" "}
                  <span className="font-bold text-[#111111]">
                    {formatNaira(submittedOrder.totalKobo)}
                  </span>{" "}
                  to the account below and tap the WhatsApp button to send your
                  receipt.
                </p>

                <div className="mt-4 grid gap-3 rounded-xl bg-[#F7F5F2] p-4 sm:grid-cols-3">
                  <div>
                    <p className="text-[11px] text-[#6E6A63] uppercase">Bank</p>
                    <p className="mt-0.5 text-xs font-semibold text-[#111111]">
                      {bankDetails.bankName}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#6E6A63] uppercase">
                      Account Name
                    </p>
                    <p className="mt-0.5 text-xs font-semibold text-[#111111]">
                      {bankDetails.accountName}
                    </p>
                  </div>
                  <div className="flex items-center justify-between sm:block">
                    <div>
                      <p className="text-[11px] text-[#6E6A63] uppercase">
                        Account Number
                      </p>
                      <p className="mt-0.5 font-mono text-sm font-bold text-[#111111]">
                        {bankDetails.accountNumber}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopy(
                          bankDetails.accountNumber,
                          "acct",
                        )
                      }
                      className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-[#111111] underline"
                    >
                      {copiedKey === "acct" ? "Copied" : "Copy"}
                    </button>
                  </div>
                </div>

                <a
                  href={transferWhatsAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#111111] px-6 py-3 text-xs font-semibold text-white transition hover:bg-[#2A2A2A]"
                >
                  <MessageCircle className="h-4 w-4" />
                  Send Transfer Proof on WhatsApp
                </a>
              </div>
            )}

            {submittedOrder.paymentMethod === "paystack" && (
              <div className="rounded-2xl border border-[#ECE8E1] bg-surface p-6">
                <h2 className="font-sans text-lg font-bold text-[#111111]">
                  Paystack Payment Preview (Phase 4 UI)
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[#5D5952] sm:text-sm">
                  Your order is saved with total{" "}
                  <span className="font-bold text-[#111111]">
                    {formatNaira(submittedOrder.totalKobo)}
                  </span>
                  . Live Paystack popup &amp; webhook verification will activate
                  in Phase 6 once your Paystack keys are added to{" "}
                  <code>.env.local</code>.
                </p>
              </div>
            )}

            {submittedOrder.paymentMethod === "pay_on_delivery" && (
              <div className="rounded-2xl border border-[#ECE8E1] bg-surface p-6">
                <h2 className="font-sans text-lg font-bold text-[#111111]">Pay on Delivery</h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[#5D5952] sm:text-sm">
                  Your order <span className="font-mono font-bold text-[#111111]">{submittedOrder.orderCode}</span> is
                  confirmed. Pay{" "}
                  <span className="font-bold text-[#111111]">{formatNaira(submittedOrder.totalKobo)}</span> when it
                  is delivered to you.
                </p>
              </div>
            )}

            {submittedOrder.paymentMethod === "pay_on_pickup" && (
              <div className="rounded-2xl border border-[#ECE8E1] bg-surface p-6">
                <h2 className="font-sans text-lg font-bold text-[#111111]">
                  Reserved for In-Store Pickup
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[#5D5952] sm:text-sm">
                  Visit{" "}
                  <span className="font-semibold text-[#111111]">
                    {STORE_INFO.address.full}
                  </span>{" "}
                  during opening hours ({STORE_INFO.hours.summary}) and share
                  your Order Code{" "}
                  <span className="font-mono font-bold text-[#111111]">
                    {submittedOrder.orderCode}
                  </span>{" "}
                  to pay{" "}
                  <span className="font-bold text-[#111111]">
                    {formatNaira(submittedOrder.totalKobo)}
                  </span>{" "}
                  at pickup.
                </p>
              </div>
            )}

            {/* Items Summary */}
            <div className="rounded-2xl border border-[#ECE8E1] bg-surface p-6">
              <h3 className="text-xs font-bold tracking-wider text-[#111111] uppercase">
                Order Summary
              </h3>
              <ul className="mt-4 divide-y divide-[#ECE8E1]">
                {submittedOrder.items.map((item) => (
                  <li
                    key={item.sku}
                    className="flex items-center justify-between gap-4 py-3"
                  >
                    <div className="flex items-center gap-3">
                      <div className="relative h-14 w-12 overflow-hidden rounded-lg bg-[#EFEDE8]">
                        <Image
                          src={item.imageUrl}
                          alt={item.name}
                          fill
                          sizes="48px"
                          className="object-cover"
                        />
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-[#111111] sm:text-sm">
                          {item.name}
                        </p>
                        <p className="text-xs text-[#6E6A63]">
                          {item.color} · Size {item.size} × {item.quantity}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-semibold text-[#111111] sm:text-sm">
                      {formatNaira(item.unitPriceKobo * item.quantity)}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="mt-4 space-y-1.5 border-t border-[#ECE8E1] pt-4 text-xs sm:text-sm">
                <div className="flex justify-between text-[#6E6A63]">
                  <span>Subtotal</span>
                  <span>{formatNaira(submittedOrder.subtotalKobo)}</span>
                </div>
                <div className="flex justify-between text-[#6E6A63]">
                  <span>
                    {submittedOrder.fulfillmentType === "pickup"
                      ? "In-Store Pickup"
                      : "Delivery Fee"}
                  </span>
                  <span>
                    {submittedOrder.deliveryFeeKobo === 0
                      ? "Free"
                      : formatNaira(submittedOrder.deliveryFeeKobo)}
                  </span>
                </div>
                <div className="flex justify-between pt-2 text-base font-bold text-[#111111]">
                  <span>Total</span>
                  <span>{formatNaira(submittedOrder.totalKobo)}</span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <Link
                href={`/orders/${submittedOrder.id}`}
                className="inline-flex items-center gap-2 rounded-full bg-[#111111] px-6 py-3 text-xs font-semibold text-white transition hover:bg-[#2A2A2A]"
              >
                Track This Order Live
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                href="/shop"
                className="inline-flex items-center rounded-full border border-[#DED9D0] px-6 py-3 text-xs font-semibold text-[#111111] transition hover:border-[#111111]"
              >
                Continue Shopping
              </Link>
              <Link
                href="/visit-us"
                className="inline-flex items-center rounded-full border border-[#DED9D0] px-6 py-3 text-xs font-semibold text-[#111111] transition hover:border-[#111111]"
              >
                Store Directions &amp; Hours
              </Link>
            </div>
          </div>
        </section>
      </main>
    );
  }

  // Hydrating / Empty Bag State
  if (isClient && items.length === 0) {
    return (
      <main className="bg-surface">
        <section className="border-b border-[#ECE8E1] bg-[#F7F5F2] py-10">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
            <p className="text-[11px] font-semibold tracking-[0.2em] text-[#6E6A63] uppercase">
              CHECKOUT
            </p>
            <h1 className="mt-2 font-sans text-3xl font-extrabold text-[#111111]">
              Your Shopping Bag
            </h1>
          </div>
        </section>

        <section className="mx-auto max-w-2xl px-4 py-20 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#F7F5F2] text-[#6E6A63]">
            <ShoppingBag className="h-7 w-7" />
          </div>
          <h2 className="mt-5 font-sans text-xl font-bold text-[#111111]">
            Your bag is currently empty
          </h2>
          <p className="mt-2 text-sm text-[#6E6A63]">
            Add your favorite pieces from Women&apos;s Wear, Men&apos;s Wear,
            Shoes, Bags, or Accessories before checking out.
          </p>
          <Link
            href="/shop"
            className="mt-7 inline-flex items-center gap-2 rounded-full bg-[#111111] px-7 py-3 text-xs font-semibold text-white transition hover:bg-[#2A2A2A]"
          >
            Explore Collection
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </section>
      </main>
    );
  }

  return (
    <main className="bg-surface">
      {/* Header Band */}
      <section className="border-b border-[#ECE8E1] bg-[#F7F5F2] py-8 sm:py-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-2 text-xs text-[#6E6A63]"
          >
            <Link href="/" className="hover:text-[#111111]">
              Home
            </Link>
            <span>/</span>
            <Link href="/shop" className="hover:text-[#111111]">
              Shop
            </Link>
            <span>/</span>
            <span className="font-medium text-[#111111]">Checkout</span>
          </nav>

          <h1 className="mt-3 font-sans text-3xl font-extrabold tracking-tight text-[#111111] uppercase sm:text-4xl">
            Checkout
          </h1>
          <p className="mt-1.5 text-xs text-[#5D5952] sm:text-sm">
            Complete your order for delivery to any state.
          </p>
        </div>
      </section>

      {/* Main Two-Column Checkout Grid */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-10">
        <form
          onSubmit={handlePlaceOrder}
          noValidate
          className="grid gap-8 lg:grid-cols-12 lg:items-start"
        >
          {/* Left Column: Customer, Fulfillment & Payment Cards */}
          <div className="space-y-6 lg:col-span-7">
            {/* 1. Contact Details Card */}
            <div className="rounded-2xl border border-[#ECE8E1] bg-surface p-6">
              <div className="flex items-center justify-between">
                <h2 className="font-sans text-base font-bold text-[#111111]">
                  1. Contact Information
                </h2>
                <span className="text-[11px] font-medium text-[#6E6A63]">
                  {isSignedIn ? "Signed in — saved details are used" : "Guest checkout — no account required"}
                </span>
              </div>

              {isSignedIn && (
                <p className="mt-2 text-[11px] text-[#6E6A63]">
                  Your saved details appear in grey. Leave a field empty to use them, or type to change it for this order.
                </p>
              )}

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="fullName"
                    className="block text-xs font-semibold text-[#111111]"
                  >
                    Full Name *
                  </label>
                  <input
                    id="fullName"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={isSignedIn && savedName ? savedName : "e.g. Chidinma Okafor"}
                    className="mt-1.5 h-11 w-full rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-4 text-sm text-[#111111] placeholder:text-[#9E9990] focus:border-[#111111] focus:bg-white focus:outline-none"
                  />
                  {fieldErrors.fullName && (
                    <p className="mt-1 text-xs text-rose-700">
                      {fieldErrors.fullName}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="phone"
                    className="block text-xs font-semibold text-[#111111]"
                  >
                    Phone / WhatsApp Number *
                  </label>
                  <input
                    id="phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder={isSignedIn && savedPhone ? savedPhone : "e.g. 0803 123 4567"}
                    className="mt-1.5 h-11 w-full rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-4 text-sm text-[#111111] placeholder:text-[#9E9990] focus:border-[#111111] focus:bg-white focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-[#6E6A63]">
                    Used for delivery updates &amp; order tracking lookup.
                  </p>
                  {fieldErrors.phone && (
                    <p className="mt-1 text-xs text-rose-700">
                      {fieldErrors.phone}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="email"
                    className="block text-xs font-semibold text-[#111111]"
                  >
                    Email Address{" "}
                    {paymentMethod === "paystack" ? "*" : "(Optional)"}
                  </label>
                  <input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={isSignedIn && savedEmail ? savedEmail : "you@example.com"}
                    className="mt-1.5 h-11 w-full rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-4 text-sm text-[#111111] placeholder:text-[#9E9990] focus:border-[#111111] focus:bg-white focus:outline-none"
                  />
                  {fieldErrors.email && (
                    <p className="mt-1 text-xs text-rose-700">
                      {fieldErrors.email}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* 2. Fulfillment Method Card */}
            <div className="rounded-2xl border border-[#ECE8E1] bg-surface p-6">
              <h2 className="font-sans text-base font-bold text-[#111111]">
                2. Delivery Address
              </h2>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => handleFulfillmentChange("delivery")}
                  className={`flex items-start gap-3 rounded-xl border p-4 text-left transition ${
                    fulfillmentType === "delivery"
                      ? "border-[#111111] bg-[#F7F5F2]"
                      : "border-[#DED9D0] bg-white hover:border-[#111111]/60"
                  }`}
                >
                  <Truck className="mt-0.5 h-4 w-4 shrink-0 text-[#111111]" />
                  <div>
                    <p className="text-xs font-bold text-[#111111]">
                      Delivery to Address
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#6E6A63]">
                      Delivered to your state
                    </p>
                  </div>
                </button>

                {/* Hidden: In-Store Pickup option. Restore to show it at checkout.
                <button
                  type="button"
                  onClick={() => handleFulfillmentChange("pickup")}
                  className={`flex items-start gap-3 rounded-xl border p-4 text-left transition ${
                    fulfillmentType === "pickup"
                      ? "border-[#111111] bg-[#F7F5F2]"
                      : "border-[#DED9D0] bg-white hover:border-[#111111]/60"
                  }`}
                >
                  <Store className="mt-0.5 h-4 w-4 shrink-0 text-[#111111]" />
                  <div>
                    <p className="text-xs font-bold text-[#111111]">
                      In-Store Pickup (Free)
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#6E6A63]">
                      Alaba Market, Lagos or Ogbete Main Market, Enugu
                    </p>
                  </div>
                </button>
                */}
              </div>

              {fulfillmentType === "delivery" ? (
                <div className="mt-5 space-y-4">
                  <div>
                    <label
                      htmlFor="deliveryState"
                      className="block text-xs font-semibold text-[#111111]"
                    >
                      Delivery State *
                    </label>
                    <select
                      id="deliveryState"
                      value={deliveryState}
                      onChange={(e) => setChosenState(e.target.value)}
                      className="mt-1.5 h-11 w-full rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-4 text-sm text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
                    >
                      <option value="">Select the state you are delivering to</option>
                      {NIGERIAN_STATES.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                    {deliveryState && (
                      <p className="mt-2 text-xs text-[#5D5952]">
                        {`Delivery fee to ${stateName(deliveryState)}: ${formatNaira(deliveryFeeKobo)}`}
                      </p>
                    )}
                    {fieldErrors.deliveryState && (
                      <p className="mt-1 text-xs text-rose-700">{fieldErrors.deliveryState}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="deliveryAddress"
                      className="block text-xs font-semibold text-[#111111]"
                    >
                      Delivery Street Address &amp; Landmark *
                    </label>
                    <input
                      id="deliveryAddress"
                      type="text"
                      value={deliveryAddress}
                      onChange={(e) => {
                        setAddressDraft(e.target.value);
                        setAddressEdited(true);
                      }}
                      placeholder="e.g. 14 Chime Avenue, Ikeja, Lagos (near..."
                      className="mt-1.5 h-11 w-full rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-4 text-sm text-[#111111] placeholder:text-[#9E9990] focus:border-[#111111] focus:bg-white focus:outline-none"
                    />
                    {fieldErrors.deliveryAddress && (
                      <p className="mt-1 text-xs text-rose-700">
                        {fieldErrors.deliveryAddress}
                      </p>
                    )}
                    <p className="mt-1 text-[11px] text-[#6E6A63]">
                      {!isSignedIn
                        ? "Edit this address for this order."
                        : savedAddress && !addressEdited
                          ? "From your account. You can change it for this order."
                          : addressChangedFromSaved
                            ? "This will also replace your saved address."
                            : "Edit this address for this order."}
                    </p>
                  </div>

                  <div>
                    <label
                      htmlFor="deliveryNote"
                      className="block text-xs font-semibold text-[#111111]"
                    >
                      Rider / Waybill Note (Optional)
                    </label>
                    <input
                      id="deliveryNote"
                      type="text"
                      value={deliveryNote}
                      onChange={(e) => setDeliveryNote(e.target.value)}
                      placeholder="Preferred bus park, call before arrival, gate code..."
                      className="mt-1.5 h-11 w-full rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-4 text-sm text-[#111111] placeholder:text-[#9E9990] focus:border-[#111111] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>
              ) : (
                /* 2x2 Pickup Info Card matching attached design language */
                <div className="mt-5 grid gap-4 rounded-xl border border-[#ECE8E1] bg-[#F7F5F2] p-4 sm:grid-cols-2">
                  <div className="flex items-start gap-2.5">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#111111]" />
                    <div>
                      <p className="text-[11px] text-[#6E6A63]">
                        Pickup Address
                      </p>
                      <p className="text-xs font-semibold text-[#111111]">
                        {STORE_INFO.address.street}, {STORE_INFO.address.city}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#111111]" />
                    <div>
                      <p className="text-[11px] text-[#6E6A63]">
                        Pickup Hours
                      </p>
                      <p className="text-xs font-semibold text-[#111111]">
                        Mon–Sat, 8:00 AM – 4:00 PM
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <Accessibility className="mt-0.5 h-4 w-4 shrink-0 text-[#111111]" />
                    <div>
                      <p className="text-[11px] text-[#6E6A63]">
                        Accessibility
                      </p>
                      <p className="text-xs font-semibold text-[#111111]">
                        Wheelchair-friendly entrance
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <Package className="mt-0.5 h-4 w-4 shrink-0 text-[#111111]" />
                    <div>
                      <p className="text-[11px] text-[#6E6A63]">Pickup Fee</p>
                      <p className="text-xs font-semibold text-[#111111]">
                        Free (₦0)
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* 3. Payment Method Card */}
            <div className="rounded-2xl border border-[#ECE8E1] bg-surface p-6">
              <h2 className="font-sans text-base font-bold text-[#111111]">
                3. Payment Method
              </h2>

              <div className="mt-4 space-y-3">
                {/* Paystack (card, bank, USSD) */}
                <button
                  type="button"
                  onClick={() => setPaymentMethod("paystack")}
                  className={`flex w-full items-start gap-3.5 rounded-xl border p-4 text-left transition ${
                    activePaymentMethod === "paystack"
                      ? "border-[#111111] bg-[#F7F5F2]"
                      : "border-[#DED9D0] bg-white hover:border-[#111111]/60"
                  }`}
                >
                  <CreditCard className="mt-0.5 h-4 w-4 shrink-0 text-[#111111]" />
                  <div className="flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#111111] sm:text-sm">
                        Pay Online with Paystack
                      </span>
                      <span className="rounded-full bg-[#111111] px-2.5 py-0.5 text-[10px] font-semibold text-white">
                        Instant
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#6E6A63]">
                      Pay securely with Debit Card, Bank Transfer, or USSD.
                    </p>
                  </div>
                </button>

                {/* Bank Transfer + WhatsApp */}
                <button
                  type="button"
                  onClick={() => setPaymentMethod("bank_transfer")}
                  className={`flex w-full items-start gap-3.5 rounded-xl border p-4 text-left transition ${
                    activePaymentMethod === "bank_transfer"
                      ? "border-[#111111] bg-[#F7F5F2]"
                      : "border-[#DED9D0] bg-white hover:border-[#111111]/60"
                  } disabled:cursor-not-allowed disabled:opacity-45`}
                >
                  <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-[#111111]" />
                  <div className="flex-1">
                    <span className="text-xs font-bold text-[#111111] sm:text-sm">
                      Direct Bank Transfer + WhatsApp Proof
                    </span>
                    <p className="mt-1 text-xs text-[#6E6A63]">
                      Reserve your items, transfer directly, and send receipt to{" "}
                      {STORE_INFO.phoneDisplay}.
                    </p>
                  </div>
                </button>

              {/* Hidden: Pay on Delivery and Pay on Pickup. Restore to show these options at checkout.
                <button
                  type="button"
                  disabled={!sameStateDelivery}
                  onClick={() => setPaymentMethod("pay_on_delivery")}
                  className={`flex w-full items-start gap-3.5 rounded-xl border p-4 text-left transition ${
                    activePaymentMethod === "pay_on_delivery"
                      ? "border-[#111111] bg-[#F7F5F2]"
                      : "border-[#DED9D0] bg-white hover:border-[#111111]/60"
                  } disabled:cursor-not-allowed disabled:opacity-45`}
                >
                  <Truck className="mt-0.5 h-4 w-4 shrink-0 text-[#111111]" />
                  <div className="flex-1">
                    <span className="text-xs font-bold text-[#111111] sm:text-sm">Pay on Delivery</span>
                    <p className="mt-1 text-xs text-[#6E6A63]">
                      {fulfillmentType !== "delivery"
                        ? "Switch fulfillment above to Delivery to enable."
                        : sameStateDelivery
                          ? "Pay by cash or transfer when your order is delivered to you."
                          : "Only available when every item is sold in the state you are delivering to."}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  disabled={fulfillmentType !== "pickup"}
                  onClick={() => setPaymentMethod("pay_on_pickup")}
                  className={`flex w-full items-start gap-3.5 rounded-xl border p-4 text-left transition ${
                    activePaymentMethod === "pay_on_pickup"
                      ? "border-[#111111] bg-[#F7F5F2]"
                      : "border-[#DED9D0] bg-white hover:border-[#111111]/60"
                  } disabled:cursor-not-allowed disabled:opacity-45`}
                >
                  <Store className="mt-0.5 h-4 w-4 shrink-0 text-[#111111]" />
                  <div className="flex-1">
                    <span className="text-xs font-bold text-[#111111] sm:text-sm">
                      Pay on Pickup (at our boutique)
                    </span>
                    <p className="mt-1 text-xs text-[#6E6A63]">
                      {fulfillmentType === "pickup"
                        ? "Pay by cash or transfer when collecting your items at our shop."
                        : "Switch fulfillment above to In-Store Pickup to enable."}
                    </p>
                  </div>
                </button>
              */}
              </div>

              {fieldErrors.paymentMethod && (
                <p className="mt-2 text-xs text-rose-700">
                  {fieldErrors.paymentMethod}
                </p>
              )}
            </div>
          </div>

          {/* Right Column: Sticky Order Summary */}
          <aside className="rounded-2xl border border-[#ECE8E1] bg-[#F7F5F2] p-6 lg:sticky lg:top-24 lg:col-span-5">
            <h2 className="font-sans text-base font-bold text-[#111111]">
              Order Summary
            </h2>

            <ul className="mt-4 divide-y divide-[#E4DFD6]">
              {items.map((item) => (
                <li key={item.sku} className="flex items-center gap-3.5 py-3.5">
                  <div className="relative h-16 w-14 shrink-0 overflow-hidden rounded-lg bg-[#EFEDE8]">
                    <Image
                      src={item.imageUrl}
                      alt={item.name}
                      fill
                      sizes="56px"
                      className="object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-[#111111] sm:text-sm">
                      {item.name}
                    </p>
                    <p className="mt-0.5 text-xs text-[#6E6A63]">
                      {item.color} · Size {item.size} × {item.quantity}
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-[#111111] sm:text-sm">
                    {formatNaira(item.unitPriceKobo * item.quantity)}
                  </span>
                </li>
              ))}
            </ul>

            <div className="mt-4 space-y-2 border-t border-[#E4DFD6] pt-4 text-xs sm:text-sm">
              <div className="flex justify-between text-[#5D5952]">
                <span>Subtotal</span>
                <span>{formatNaira(subtotalKobo)}</span>
              </div>
              <div className="flex justify-between text-[#5D5952]">
                <span>
                  {fulfillmentType === "pickup"
                    ? "In-Store Pickup"
                    : `Delivery to ${stateName(deliveryState) || "your state"}`}
                </span>
                <span>
                  {deliveryFeeKobo === 0 ? "Free" : formatNaira(deliveryFeeKobo)}
                </span>
              </div>
              <div className="flex justify-between border-t border-[#E4DFD6] pt-3 text-base font-extrabold text-[#111111]">
                <span>Total</span>
                <span>{formatNaira(totalKobo)}</span>
              </div>
            </div>

            {submitError && (
              <p role="alert" className="mt-4 rounded-xl bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                {submitError}
              </p>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#111111] px-6 text-xs font-semibold tracking-wider text-white uppercase transition hover:bg-[#2A2A2A] disabled:opacity-60"
            >
              {isSubmitting ? "Placing order…" : `Place Order — ${formatNaira(totalKobo)}`}
              <ArrowRight className="h-4 w-4" />
            </button>

            <div className="mt-4 flex items-center justify-center gap-2 text-[11px] text-[#6E6A63]">
              <ShieldCheck className="h-4 w-4 text-[#111111]" />
              <span>Includes live order &amp; delivery tracking</span>
            </div>
          </aside>
        </form>
      </section>
    </main>
  );
}
