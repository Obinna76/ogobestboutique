"use client";

import Image from "next/image";
import { saveDeliveryAddress } from "@/lib/firebase/account";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  MessageCircle,
  ShieldCheck,
  ShoppingBag,
} from "lucide-react";
import { getClientAuth } from "@/lib/firebase/client";
import { useAccountStore } from "@/lib/store/account-store";
import { STORE_INFO } from "@/lib/constants/store";
import { useBankTransferDetails } from "@/lib/data/bank-transfer-client";
import { NIGERIAN_STATES, stateName } from "@/lib/constants/nigeria-states";
import { previewDeliveryFeeKobo, useDeliveryTable } from "@/lib/collection/client";
import { selectCartSubtotalKobo, useCartStore } from "@/lib/store/cart-store";
import { formatNaira } from "@/lib/utils/currency";
import { buildTransferProofWhatsAppUrl } from "@/lib/utils/whatsapp";
import { checkoutFormSchema, type CheckoutFormValues } from "@/lib/validation/checkout";
import type { FulfillmentType, Order, PaymentMethod } from "@/types/store";
import { OrderSummary, ReviewSection, type CheckoutStepDef } from "@/components/checkout/CheckoutSteps";

/** Delivery to the buyer's address is the only option, and Paystack the only payment method. */
const FULFILLMENT: FulfillmentType = "delivery";
const PAYMENT: PaymentMethod = "paystack";

const CONTACT = 0;
const DELIVERY = 1;
const REVIEW = 2;

const STEPS: readonly CheckoutStepDef[] = [
  { title: "Contact", description: "Who should we contact about this order?" },
  { title: "Delivery", description: "Where should we send your order?" },
  { title: "Review", description: "Check your details, then pay securely with Paystack." },
];

type FieldErrors = Partial<Record<keyof CheckoutFormValues, string>>;

/** The form fields each step checks before the buyer can continue. Review checks everything. */
const STEP_FIELDS: Record<number, Array<keyof CheckoutFormValues>> = {
  [CONTACT]: ["fullName", "phone", "email"],
  [DELIVERY]: ["deliveryState", "deliveryAddress", "deliveryNote"],
  [REVIEW]: [],
};

const inputClass =
  "mt-1.5 h-11 w-full rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-4 text-sm text-[#111111] placeholder:text-[#9E9990] focus:border-[#111111] focus:bg-white focus:outline-none aria-[invalid=true]:border-rose-400";
const labelClass = "block text-xs font-semibold text-[#111111]";
const hintClass = "mt-1 text-[11px] text-[#6E6A63]";
const errorClass = "mt-1 text-xs text-rose-700";

function collectErrors(issues: Array<{ path: PropertyKey[]; message: string }>): FieldErrors {
  const errors: FieldErrors = {};
  for (const issue of issues) {
    const key = issue.path[0] as keyof CheckoutFormValues | undefined;
    if (key && !errors[key]) errors[key] = issue.message;
  }
  return errors;
}

function pickErrors(errors: FieldErrors, fields: Array<keyof CheckoutFormValues>): FieldErrors {
  return Object.fromEntries(fields.filter((f) => errors[f]).map((f) => [f, errors[f]])) as FieldErrors;
}

/** The earliest step holding one of these errors, so the buyer is sent straight to it. */
function firstStepWithError(errors: FieldErrors): number {
  const order = [CONTACT, DELIVERY, REVIEW];
  return order.find((step) => STEP_FIELDS[step].some((f) => errors[f])) ?? REVIEW;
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
  chosenState: string;
  addressDraft: string;
  addressEdited: boolean;
  deliveryNote: string;
  step?: number;
  maxStep?: number;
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

const emptySubscribe = () => () => {};
function useIsClient(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
}

export function CheckoutClient() {
  const isClient = useIsClient();
  const items = useCartStore((state) => state.items);
  const subtotalKobo = useCartStore(selectCartSubtotalKobo);
  const clearCart = useCartStore((state) => state.clearCart);

  // Signed-in customers' saved details are used when a field is left empty, and their Contact step is skipped.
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
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submittedOrder, setSubmittedOrder] = useState<Order | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Index into STEPS (Contact, Delivery, Review) and the furthest index reached.
  const [step, setStep] = useState(CONTACT);
  const [maxStep, setMaxStep] = useState(CONTACT);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const topRef = useRef<HTMLElement>(null);
  const stepMovedRef = useRef(false);

  // Contact is skipped for signed-in customers unless one of its fields needs fixing.
  const contactHasErrors = STEP_FIELDS[CONTACT].some((f) => fieldErrors[f]);
  const currentStep = isSignedIn && step === CONTACT && !contactHasErrors ? DELIVERY : step;
  const visibleSteps = isSignedIn ? STEPS.slice(1) : STEPS;
  const visibleIndex = visibleSteps.indexOf(STEPS[currentStep]);
  const isReview = currentStep === REVIEW;

  // Empty contact fields fall back to the signed-in customer's saved details.
  const resolvedName = fullName.trim() || (isSignedIn ? savedName : "");
  const resolvedPhone = phone.trim() || (isSignedIn ? savedPhone : "");
  const resolvedEmail = email.trim() || (isSignedIn ? savedEmail : "");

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
        setChosenState(d.chosenState);
        setAddressDraft(d.addressDraft);
        setAddressEdited(d.addressEdited);
        setDeliveryNote(d.deliveryNote);
        if (typeof d.step === "number") {
          const restored = Math.max(0, Math.min(REVIEW, d.step));
          setStep(restored);
          setMaxStep(Math.max(restored, Math.min(REVIEW, d.maxStep ?? restored)));
        }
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
        chosenState,
        addressDraft,
        addressEdited,
        deliveryNote,
        step,
        maxStep,
      },
    });
  }, [fullName, phone, email, chosenState, addressDraft, addressEdited, deliveryNote, step, maxStep]);

  // On a step change, bring the step into view and move focus to its heading for keyboard and screen readers.
  useEffect(() => {
    if (!stepMovedRef.current) return;
    stepMovedRef.current = false;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    topRef.current?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    headingRef.current?.focus({ preventScroll: true });
  }, [step]);

  const previewFeeKobo = previewDeliveryFeeKobo(
    deliveryTable,
    deliveryState,
    items.map((item) => item.originState),
  );
  const deliveryFeeKobo = previewFeeKobo ?? 0;
  const totalKobo = subtotalKobo + deliveryFeeKobo;
  const deliveryFeeLabel = !deliveryState
    ? "Choose a state"
    : previewFeeKobo === null
      ? "Calculating…"
      : previewFeeKobo === 0
        ? "Free"
        : formatNaira(previewFeeKobo);
  const deliveryLabel = `Delivery to ${stateName(deliveryState) || "your state"}`;
  const itemCount = items.reduce((count, item) => count + item.quantity, 0);

  function handleCopy(value: string, key: string) {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    }
  }

  function goToStep(index: number) {
    const next = Math.max(CONTACT, Math.min(REVIEW, index));
    setFieldErrors({});
    setSubmitError(null);
    stepMovedRef.current = true;
    setStep(next);
    setMaxStep((prev) => Math.max(prev, next));
  }

  /** Continue checks only the current step; Pay checks everything and returns to the first problem. */
  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (items.length === 0 || isSubmitting) return;

    const parsed = checkoutFormSchema.safeParse({
      fullName: resolvedName,
      phone: resolvedPhone,
      email: resolvedEmail,
      fulfillmentType: FULFILLMENT,
      deliveryState,
      deliveryAddress: deliveryAddress.trim(),
      deliveryNote,
      paymentMethod: PAYMENT,
    });
    const errors = parsed.success ? {} : collectErrors(parsed.error.issues);

    if (!isReview) {
      const stepErrors = pickErrors(errors, STEP_FIELDS[currentStep]);
      if (Object.keys(stepErrors).length > 0) {
        setFieldErrors(stepErrors);
        return;
      }
      goToStep(currentStep + 1);
      return;
    }

    if (!parsed.success) {
      const target = firstStepWithError(errors);
      goToStep(target);
      setFieldErrors(pickErrors(errors, STEP_FIELDS[target]));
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
      <section ref={topRef} className="mx-auto max-w-7xl scroll-mt-24 px-4 py-2 sm:px-6 sm:py-10 lg:px-10">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
          <div className="space-y-5 lg:col-span-7">
            {/* Phone: the order summary folds away above the step */}
            <details className="group rounded-2xl border border-[#ECE8E1] bg-[#F7F5F2] lg:hidden">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 [&::-webkit-details-marker]:hidden">
                <span className="flex items-center gap-2 text-xs font-semibold text-[#111111]">
                  <ShoppingBag className="h-4 w-4" aria-hidden />
                  <span className="group-open:hidden">Show order summary</span>
                  <span className="hidden group-open:inline">Hide order summary</span>
                  <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" aria-hidden />
                </span>
                <span className="text-sm font-extrabold text-[#111111]">{formatNaira(totalKobo)}</span>
              </summary>
              <div className="border-t border-[#E4DFD6] px-5 pb-5">
                <OrderSummary
                  items={items}
                  subtotalKobo={subtotalKobo}
                  deliveryLabel={deliveryLabel}
                  deliveryFeeLabel={deliveryFeeLabel}
                  totalKobo={totalKobo}
                />
              </div>
            </details>

            <form
              onSubmit={handleSubmit}
              noValidate
              className="overflow-hidden rounded-2xl border border-[#ECE8E1] bg-surface shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
            >
              <header className="border-b border-[#ECE8E1] px-5 py-5 sm:px-7">
                <p className="text-[11px] font-semibold tracking-[0.18em] text-[#6E6A63] uppercase">
                  Step {visibleIndex + 1} of {visibleSteps.length}
                </p>
                <h2
                  ref={headingRef}
                  tabIndex={-1}
                  className="mt-1 font-sans text-xl font-extrabold tracking-tight text-[#111111] outline-none sm:text-2xl"
                >
                  {STEPS[currentStep].title}
                </h2>
                <p className="mt-1 text-xs text-[#6E6A63] sm:text-sm">{STEPS[currentStep].description}</p>
              </header>

              <div className="px-5 py-6 sm:px-7">
                {/* Contact */}
                {currentStep === CONTACT && (
                  <div className="space-y-5">
                    <p className="inline-flex rounded-full bg-[#F7F5F2] px-3 py-1 text-[11px] font-medium text-[#5D5952]">
                      Guest checkout. No account needed.
                    </p>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="sm:col-span-2">
                        <label htmlFor="fullName" className={labelClass}>
                          Full name *
                        </label>
                        <input
                          id="fullName"
                          type="text"
                          autoComplete="name"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="e.g. Chidinma Okafor"
                          aria-invalid={!!fieldErrors.fullName}
                          aria-describedby={fieldErrors.fullName ? "fullName-error" : undefined}
                          className={inputClass}
                        />
                        {fieldErrors.fullName && (
                          <p id="fullName-error" className={errorClass}>
                            {fieldErrors.fullName}
                          </p>
                        )}
                      </div>

                      <div>
                        <label htmlFor="phone" className={labelClass}>
                          Phone / WhatsApp number *
                        </label>
                        <input
                          id="phone"
                          type="tel"
                          autoComplete="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="e.g. 0803 123 4567"
                          aria-invalid={!!fieldErrors.phone}
                          aria-describedby="phone-hint"
                          className={inputClass}
                        />
                        <p id="phone-hint" className={hintClass}>
                          {fieldErrors.phone ? (
                            <span className="text-rose-700">{fieldErrors.phone}</span>
                          ) : (
                            "For delivery updates and order tracking."
                          )}
                        </p>
                      </div>

                      <div>
                        <label htmlFor="email" className={labelClass}>
                          Email address *
                        </label>
                        <input
                          id="email"
                          type="email"
                          autoComplete="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="you@example.com"
                          aria-invalid={!!fieldErrors.email}
                          aria-describedby="email-hint"
                          className={inputClass}
                        />
                        <p id="email-hint" className={hintClass}>
                          {fieldErrors.email ? (
                            <span className="text-rose-700">{fieldErrors.email}</span>
                          ) : (
                            "Your payment receipt is sent here."
                          )}
                        </p>
                      </div>
                    </div>
                    <button
                      type="submit"
                      className="mt-6 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#111111] px-7 text-xs font-semibold tracking-wider text-white uppercase transition hover:bg-[#2A2A2A]"
                    >
                      Continue to {STEPS[currentStep + 1].title.toLowerCase()}
                      <ArrowRight className="h-4 w-4" aria-hidden />
                    </button>
                  </div>
                )}

                {/* Delivery */}
                {currentStep === DELIVERY && (
                  <div className="space-y-5">
                    <div>
                      <label htmlFor="deliveryState" className={labelClass}>
                        Delivery state *
                      </label>
                      <select
                        id="deliveryState"
                        value={deliveryState}
                        onChange={(e) => setChosenState(e.target.value)}
                        aria-invalid={!!fieldErrors.deliveryState}
                        aria-describedby="deliveryState-hint"
                        className={inputClass}
                      >
                        <option value="">Select the state you are delivering to</option>
                        {NIGERIAN_STATES.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                      <p id="deliveryState-hint" className={hintClass}>
                        {fieldErrors.deliveryState ? (
                          <span className="text-rose-700">{fieldErrors.deliveryState}</span>
                        ) : deliveryState ? (
                          <>
                            Delivery fee to {stateName(deliveryState)}:{" "}
                            <span className="font-semibold text-[#111111]">{deliveryFeeLabel}</span>
                          </>
                        ) : (
                          "The delivery fee depends on the state."
                        )}
                      </p>
                    </div>

                    <div>
                      <label htmlFor="deliveryAddress" className={labelClass}>
                        Street address and landmark *
                      </label>
                      <input
                        id="deliveryAddress"
                        type="text"
                        autoComplete="street-address"
                        value={deliveryAddress}
                        onChange={(e) => {
                          setAddressDraft(e.target.value);
                          setAddressEdited(true);
                        }}
                        placeholder="e.g. 14 Chime Avenue, Ikeja (near the filling station)"
                        aria-invalid={!!fieldErrors.deliveryAddress}
                        aria-describedby="deliveryAddress-hint"
                        className={inputClass}
                      />
                      <p id="deliveryAddress-hint" className={hintClass}>
                        {fieldErrors.deliveryAddress ? (
                          <span className="text-rose-700">{fieldErrors.deliveryAddress}</span>
                        ) : savedAddress && !addressEdited ? (
                          "From your account. You can change it for this order."
                        ) : addressChangedFromSaved ? (
                          "This will also replace your saved address."
                        ) : (
                          "Include a landmark so the rider finds you easily."
                        )}
                      </p>
                    </div>

                    <div>
                      <label htmlFor="deliveryNote" className={labelClass}>
                        Note for the rider <span className="font-normal text-[#6E6A63]">(optional)</span>
                      </label>
                      <input
                        id="deliveryNote"
                        type="text"
                        value={deliveryNote}
                        onChange={(e) => setDeliveryNote(e.target.value)}
                        placeholder="Preferred bus park, call before arrival, gate code…"
                        className={inputClass}
                      />
                    </div>
                    <button
                      type="submit"
                      className="mt-6 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#111111] px-7 text-xs font-semibold tracking-wider text-white uppercase transition hover:bg-[#2A2A2A]"
                    >
                      Continue to {STEPS[currentStep + 1].title.toLowerCase()}
                      <ArrowRight className="h-4 w-4" aria-hidden />
                    </button>
                  </div>
                )}

                {/* Review: the Paystack button sits here, at the end of the last step */}
                {currentStep === REVIEW && (
                  <div className="space-y-5">
                    <div className="divide-y divide-[#ECE8E1] rounded-xl border border-[#ECE8E1]">
                      <ReviewSection title="Contact" onEdit={isSignedIn ? undefined : () => goToStep(CONTACT)}>
                        <p className="font-semibold">{resolvedName}</p>
                        <p className="text-[#5D5952]">{resolvedPhone}</p>
                        {resolvedEmail && <p className="text-[#5D5952]">{resolvedEmail}</p>}
                      </ReviewSection>
                      <ReviewSection title="Delivery" onEdit={() => goToStep(DELIVERY)}>
                        <p className="font-semibold">{stateName(deliveryState)}</p>
                        <p className="text-[#5D5952]">{deliveryAddress}</p>
                        {deliveryNote.trim() && <p className="text-[#6E6A63] italic">“{deliveryNote.trim()}”</p>}
                      </ReviewSection>
                    </div>

                    <div className="flex items-center justify-between rounded-xl bg-[#F7F5F2] px-4 py-3.5">
                      <span className="text-sm font-semibold text-[#111111]">Total to pay</span>
                      <span className="text-lg font-extrabold text-[#111111]">{formatNaira(totalKobo)}</span>
                    </div>

                    {submitError && (
                      <p role="alert" className="rounded-xl bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                        {submitError}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#111111] px-7 text-xs font-semibold tracking-wider text-white uppercase transition hover:bg-[#2A2A2A] disabled:opacity-60"
                    >
                      {isSubmitting ? "Opening Paystack…" : `Pay with Paystack · ${formatNaira(totalKobo)}`}
                      {!isSubmitting && <ArrowRight className="h-4 w-4" aria-hidden />}
                    </button>
                    <p className="text-center text-[11px] text-[#6E6A63]">
                      You will be taken to Paystack&apos;s secure page to pay by card, bank transfer or USSD.
                    </p>
                  </div>
                )}
              </div>

              <p className="flex items-center justify-center gap-1.5 px-5 pb-6 text-[11px] text-[#6E6A63] sm:px-7">
                <ShieldCheck className="h-4 w-4 text-[#111111]" aria-hidden />
                Secure checkout
              </p>
            </form>
          </div>

          {/* Desktop: order summary beside the steps */}
          <aside className="hidden rounded-2xl border border-[#ECE8E1] bg-[#F7F5F2] p-6 lg:sticky lg:top-24 lg:col-span-5 lg:block">
            <div className="flex items-center justify-between">
              <h2 className="font-sans text-base font-bold text-[#111111]">Order summary</h2>
              <span className="text-xs text-[#6E6A63]">
                {itemCount} {itemCount === 1 ? "item" : "items"}
              </span>
            </div>
            <div className="mt-2">
              <OrderSummary
                items={items}
                subtotalKobo={subtotalKobo}
                deliveryLabel={deliveryLabel}
                deliveryFeeLabel={deliveryFeeLabel}
                totalKobo={totalKobo}
              />
            </div>
            <div className="mt-5 flex items-center gap-2 border-t border-[#E4DFD6] pt-4 text-[11px] text-[#6E6A63]">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#111111]" aria-hidden />
              <span>Secure payment, with live order and delivery tracking.</span>
            </div>
          </aside>
        </div>
      </section>
    </main>
  );
}
