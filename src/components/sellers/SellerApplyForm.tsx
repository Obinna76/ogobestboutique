"use client";

import Image from "next/image";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { uploadShopFrontImage } from "@/lib/cloudinary/upload";
import {
  fetchBankOptions,
  submitSellerApplication,
  type PaystackBankOption,
} from "@/lib/sellers/client";
import { SELLER_AGREEMENT, SELLER_AGREEMENT_TITLE, SELLER_AGREEMENT_VERSION } from "@/lib/sellers/agreement";
import { StateSelect } from "@/components/account/AuthModal";
import { sellerApplicationSchema } from "@/lib/sellers/schema";
import type { ProductImage, Seller } from "@/types/store";

const inputClass =
  "mt-1.5 h-11 w-full rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-4 text-sm text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none";
const labelClass = "block text-xs font-semibold text-[#111111]";

export function SellerApplyForm({ onSubmitted }: { onSubmitted: (seller: Seller) => void }) {
  const [businessName, setBusinessName] = useState("");
  const [businessAddress, setBusinessAddress] = useState("");
  const [state, setState] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [banks, setBanks] = useState<PaystackBankOption[]>([]);
  const [bankLoadError, setBankLoadError] = useState<string | null>(null);
  const [bankCode, setBankCode] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [shopFile, setShopFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [agreed, setAgreed] = useState(false);

  const previewUrl = useMemo(() => (shopFile ? URL.createObjectURL(shopFile) : null), [shopFile]);
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  useEffect(() => {
    fetchBankOptions()
      .then(setBanks)
      .catch((err: unknown) =>
        setBankLoadError(err instanceof Error ? err.message : "Could not load banks."),
      );
  }, []);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setError(null);

    if (!shopFile) {
      setError("Upload a photo of your shop front.");
      return;
    }
    if (!agreed) {
      setError("Please read and tick that you agree to the Seller Agreement.");
      return;
    }
    const bankName = banks.find((b) => b.code === bankCode)?.name ?? "";
    const draft = { businessName, businessAddress, state, whatsappNumber, bankCode, bankName, accountNumber };
    // Check the text fields before uploading anything.
    const check = sellerApplicationSchema.pick({
      businessName: true,
      businessAddress: true,
      state: true,
      whatsappNumber: true,
      bankCode: true,
      bankName: true,
      accountNumber: true,
    }).safeParse(draft);
    if (!check.success) {
      setError(check.error.issues[0]?.message ?? "Check the form and try again.");
      return;
    }

    setBusy(true);
    try {
      const image: ProductImage = await uploadShopFrontImage(shopFile, check.data.businessName);
      const seller = await submitSellerApplication({
        ...check.data,
        shopFrontImage: { publicId: image.publicId, url: image.url, alt: image.alt },
        agreementAccepted: true,
      });
      onSubmitted(seller);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <label className={labelClass}>Business name *</label>
        <input
          type="text"
          required
          value={businessName}
          onChange={(e) => setBusinessName(e.target.value)}
          className={inputClass}
        />
      </div>

      <div>
        <label className={labelClass}>Business address *</label>
        <textarea
          required
          rows={2}
          value={businessAddress}
          onChange={(e) => setBusinessAddress(e.target.value)}
          className="mt-1.5 w-full rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-4 py-2 text-sm text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
        />
      </div>

      <div>
        <label className={labelClass}>State your business is in *</label>
        <StateSelect value={state} onChange={setState} />
        <p className="mt-1 text-[11px] text-[#6E6A63]">
          Your products are sold from this state. You can&apos;t change it after you apply; contact admin if it needs to change.
        </p>
      </div>

      <div>
        <label className={labelClass}>WhatsApp number *</label>
        <input
          type="tel"
          inputMode="tel"
          required
          value={whatsappNumber}
          onChange={(e) => setWhatsappNumber(e.target.value)}
          placeholder="e.g. 08012345678"
          className={inputClass}
        />
        <p className="mt-1 text-[11px] text-[#6E6A63]">
          OgoBest contacts you on this number about collecting your orders.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={labelClass}>Bank *</label>
          <select
            required
            value={bankCode}
            onChange={(e) => setBankCode(e.target.value)}
            className={inputClass}
            disabled={banks.length === 0}
          >
            <option value="">{banks.length === 0 ? "Loading banks…" : "Choose your bank"}</option>
            {banks.map((bank, index) => (
              // The bank list can repeat a code, so the position is part of the key.
              <option key={`${bank.code}-${index}`} value={bank.code}>
                {bank.name}
              </option>
            ))}
          </select>
          {bankLoadError && <p className="mt-1 text-xs text-red-700">{bankLoadError}</p>}
        </div>

        <div>
          <label className={labelClass}>Account number *</label>
          <input
            type="text"
            inputMode="numeric"
            required
            maxLength={10}
            value={accountNumber}
            onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, ""))}
            placeholder="10 digits"
            className={inputClass}
          />
        </div>
      </div>
      <p className="-mt-3 text-[11px] text-[#6E6A63]">
        We check the account name with your bank before saving. Payouts go to this account.
      </p>

      <div>
        <label className={labelClass}>Photo of your shop front *</label>
        <label className="mt-1.5 flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-[#DED9D0] bg-[#F7F5F2] px-4 py-3 text-xs text-[#6E6A63] hover:border-[#111111]">
          {shopFile ? (
            <span className="truncate font-semibold text-[#111111]">{shopFile.name}</span>
          ) : (
            "Choose an image (max 8 MB)"
          )}
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(e) => setShopFile(e.target.files?.[0] ?? null)}
          />
        </label>
        {previewUrl && (
          <div className="relative mt-3 h-32 w-full overflow-hidden rounded-xl bg-[#EFEDE8]">
            <Image
              src={previewUrl}
              alt="Shop front preview"
              fill
              unoptimized
              sizes="100vw"
              className="object-cover"
            />
          </div>
        )}
      </div>

      <div>
        <p className={labelClass}>{SELLER_AGREEMENT_TITLE}</p>
        <div className="mt-2 max-h-64 space-y-4 overflow-y-auto rounded-xl border border-[#DED9D0] bg-[#F7F5F2] p-4 text-xs leading-relaxed text-[#4D4942]">
          {SELLER_AGREEMENT.map((section) => (
            <section key={section.heading}>
              <h3 className="font-semibold text-[#111111]">{section.heading}</h3>
              {section.body.map((paragraph) => (
                <p key={paragraph} className="mt-1">
                  {paragraph}
                </p>
              ))}
            </section>
          ))}
          <p className="text-[11px] text-[#6E6A63]">Agreement version {SELLER_AGREEMENT_VERSION}</p>
        </div>

        <label className="mt-3 flex items-start gap-3 text-xs text-[#111111]">
          <input
            type="checkbox"
            checked={agreed}
            onChange={(e) => setAgreed(e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 accent-[#111111]"
          />
          <span>I have read and agree to the {SELLER_AGREEMENT_TITLE}.</span>
        </label>
      </div>

      {error && (
        <p role="alert" className="text-xs text-red-700">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={busy || !agreed}
        className="h-11 w-full rounded-full bg-[#111111] text-xs font-semibold tracking-wide text-white hover:bg-[#2A2A2A] disabled:opacity-60"
      >
        {busy ? "Submitting…" : "Submit application"}
      </button>
    </form>
  );
}
