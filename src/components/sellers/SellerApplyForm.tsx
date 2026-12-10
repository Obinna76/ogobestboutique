"use client";

import Image from "next/image";
import { useEffect, useState, type FormEvent } from "react";
import { uploadShopFrontImage } from "@/lib/cloudinary/upload";
import {
  fetchBankOptions,
  submitSellerApplication,
  type PaystackBankOption,
} from "@/lib/sellers/client";
import { sellerApplicationSchema } from "@/lib/sellers/schema";
import type { ProductImage, Seller } from "@/types/store";

const inputClass =
  "mt-1.5 h-11 w-full rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-4 text-sm text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none";
const labelClass = "block text-xs font-semibold text-[#111111]";

export function SellerApplyForm({ onSubmitted }: { onSubmitted: (seller: Seller) => void }) {
  const [businessName, setBusinessName] = useState("");
  const [businessAddress, setBusinessAddress] = useState("");
  const [banks, setBanks] = useState<PaystackBankOption[]>([]);
  const [bankLoadError, setBankLoadError] = useState<string | null>(null);
  const [bankCode, setBankCode] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [shopFile, setShopFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!shopFile) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(shopFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [shopFile]);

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
    const bankName = banks.find((b) => b.code === bankCode)?.name ?? "";
    const draft = { businessName, businessAddress, bankCode, bankName, accountNumber };
    // Check the text fields before uploading anything.
    const check = sellerApplicationSchema.pick({
      businessName: true,
      businessAddress: true,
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
            {banks.map((bank) => (
              <option key={bank.code} value={bank.code}>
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

      {error && (
        <p role="alert" className="text-xs text-red-700">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={busy}
        className="h-11 w-full rounded-full bg-[#111111] text-xs font-semibold tracking-wide text-white hover:bg-[#2A2A2A] disabled:opacity-60"
      >
        {busy ? "Submitting…" : "Submit application"}
      </button>
    </form>
  );
}
