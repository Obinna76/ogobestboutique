"use client";

import Image from "next/image";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { uploadShopFrontImage } from "@/lib/cloudinary/upload";
import { fetchBankOptions, submitSellerApplication, type PaystackBankOption } from "@/lib/sellers/client";
import { SELLER_AGREEMENT, SELLER_AGREEMENT_TITLE, SELLER_AGREEMENT_VERSION } from "@/lib/sellers/agreement";
import { StateSelect } from "@/components/account/AuthModal";
import { sellerApplicationSchema } from "@/lib/sellers/schema";
import { aboutYouPartError, EMPTY_ABOUT_YOU } from "@/lib/registration/about-you";
import { useAccountStore } from "@/lib/store/account-store";
import { AboutYouFields, type AboutYouDraft } from "@/components/ui/AboutYouFields";
import { Stepper, StepNav } from "@/components/ui/Stepper";
import { LiveSelfie } from "@/components/ui/LiveSelfie";
import type { SelfieSubmit } from "@/lib/business/selfie-schema";
import { ErrorLine, PartnerCard, inputClass, labelClass } from "@/components/partner/ui";
import type { ProductImage, Seller } from "@/types/store";

const STEPS = [
  { title: "Name" },
  { title: "Contact" },
  { title: "Business" },
  { title: "Shop" },
  { title: "Payout" },
  { title: "Selfie" },
  { title: "Agreement" },
];
const LAST_STEP = STEPS.length - 1;

/** Seller application in short steps. Admin approves each seller before they can post products. */
export function SellerApplyForm({ onSubmitted }: { onSubmitted: (seller: Seller) => void }) {
  const accountEmail = useAccountStore((s) => s.user?.email ?? "");
  const [step, setStep] = useState(0);
  const [about, setAbout] = useState<AboutYouDraft>({ ...EMPTY_ABOUT_YOU, email: accountEmail, sameAsPhone: true });
  const [business, setBusiness] = useState({ businessName: "", businessAddress: "", state: "" });
  const [shopFile, setShopFile] = useState<File | null>(null);
  const [bankCode, setBankCode] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [banks, setBanks] = useState<PaystackBankOption[]>([]);
  const [bankLoadError, setBankLoadError] = useState<string | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [selfie, setSelfie] = useState<SelfieSubmit | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const aboutValues = { ...about, email: about.email || accountEmail };

  const previewUrl = useMemo(() => (shopFile ? URL.createObjectURL(shopFile) : null), [shopFile]);
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  useEffect(() => {
    fetchBankOptions()
      .then(setBanks)
      .catch((err: unknown) => setBankLoadError(err instanceof Error ? err.message : "Could not load banks."));
  }, []);

  /** Checks only the fields on the current step. */
  function checkStep(index: number): string | null {
    if (index === 0) return aboutYouPartError(aboutValues, "identity");
    if (index === 1) return aboutYouPartError(aboutValues, "contact");
    if (index === 2) {
      const check = sellerApplicationSchema.pick({ businessName: true, businessAddress: true }).safeParse(business);
      return check.success ? null : (check.error.issues[0]?.message ?? "Check your business details.");
    }
    if (index === 3) {
      if (!business.state) return "Choose the state your business is in.";
      if (!shopFile) return "Upload a photo of your shop front.";
      return null;
    }
    if (index === 5) return selfie ? null : "Take your live selfie to continue.";
    if (index === 4) {
      const bank = sellerApplicationSchema.pick({ bankCode: true, accountNumber: true }).safeParse({ bankCode, accountNumber });
      return bank.success ? null : (bank.error.issues[0]?.message ?? "Check your bank details.");
    }
    return agreed ? null : "Please read and tick that you agree to the Seller Agreement.";
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const problem = checkStep(step);
    if (problem) {
      setError(problem);
      return;
    }
    if (step < LAST_STEP) {
      setStep(step + 1);
      return;
    }
    void send();
  }

  async function send() {
    if (!shopFile || !selfie) return;
    const bankName = banks.find((b) => b.code === bankCode)?.name ?? "";
    const draft = {
      ownerName: aboutValues.name,
      phone: aboutValues.phone,
      whatsappNumber: aboutValues.whatsappNumber,
      ...business,
      bankCode,
      bankName,
      accountNumber,
      selfie,
    };
    const check = sellerApplicationSchema
      .omit({ shopFrontImage: true, agreementAccepted: true })
      .safeParse(draft);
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
    <PartnerCard className="mx-auto max-w-md space-y-6 sm:p-7">
      <Stepper steps={STEPS} current={step} />
      <form onSubmit={handleSubmit} className="space-y-6">
        {step === 0 && <AboutYouFields value={aboutValues} onChange={setAbout} part="identity" />}
        {step === 1 && <AboutYouFields value={aboutValues} onChange={setAbout} part="contact" emailLocked />}

        {step === 2 && (
          <div className="space-y-5">
            <label className={labelClass}>
              Business name
              <input className={inputClass} value={business.businessName} onChange={(e) => setBusiness({ ...business, businessName: e.target.value })} />
            </label>
            <label className={labelClass}>
              Business address
              <textarea
                rows={2}
                className="mt-1.5 w-full rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-4 py-2 text-sm text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
                value={business.businessAddress}
                onChange={(e) => setBusiness({ ...business, businessAddress: e.target.value })}
              />
            </label>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-5">
            <div>
              <span className={labelClass}>State your business is in</span>
              <div className="mt-1.5">
                <StateSelect value={business.state} onChange={(state) => setBusiness({ ...business, state })} />
              </div>
              <p className="mt-1 text-[11px] text-[#6E6A63]">Your products are sold from this state. You cannot change it after you apply.</p>
            </div>
            <div>
              <span className={labelClass}>Photo of your shop front</span>
              <label className="mt-1.5 flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-[#DED9D0] bg-[#F7F5F2] px-4 py-3 text-xs text-[#6E6A63] hover:border-[#111111]">
                {shopFile ? <span className="truncate font-semibold text-[#111111]">{shopFile.name}</span> : "Choose an image (max 8 MB)"}
                <input type="file" accept="image/*" className="sr-only" onChange={(e) => setShopFile(e.target.files?.[0] ?? null)} />
              </label>
              {previewUrl && (
                <div className="relative mt-3 h-32 w-full overflow-hidden rounded-xl bg-[#EFEDE8]">
                  <Image src={previewUrl} alt="Shop front preview" fill unoptimized sizes="100vw" className="object-cover" />
                </div>
              )}
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-5">
            <label className={labelClass}>
              Bank
              <select className={inputClass} value={bankCode} onChange={(e) => setBankCode(e.target.value)} disabled={banks.length === 0}>
                <option value="">{banks.length === 0 ? "Loading banks…" : "Choose your bank"}</option>
                {banks.map((bank, index) => (
                  <option key={`${bank.code}-${index}`} value={bank.code}>
                    {bank.name}
                  </option>
                ))}
              </select>
              {bankLoadError && <span className="mt-1 block text-xs text-red-700">{bankLoadError}</span>}
            </label>
            <label className={labelClass}>
              Account number
              <input
                className={inputClass}
                inputMode="numeric"
                maxLength={10}
                placeholder="10 digits"
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, ""))}
              />
            </label>
            <p className="text-[11px] text-[#6E6A63]">We check the account name with your bank before saving. Payouts go to this account.</p>
          </div>
        )}

        {step === 5 && <LiveSelfie onCaptured={setSelfie} />}

        {step === 6 && (
          <div className="space-y-4">
            <p className={labelClass}>{SELLER_AGREEMENT_TITLE}</p>
            <div className="max-h-56 space-y-4 overflow-y-auto rounded-xl border border-[#DED9D0] bg-[#F7F5F2] p-4 text-xs leading-relaxed text-[#4D4942]">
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
            <label className="flex items-start gap-3 text-xs text-[#111111]">
              <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-[#111111]" />
              <span>I have read and agree to the {SELLER_AGREEMENT_TITLE}.</span>
            </label>
          </div>
        )}

        <ErrorLine message={error} />
        <StepNav
          onBack={step > 0 ? () => { setError(null); setStep(step - 1); } : undefined}
          nextLabel={step === LAST_STEP ? "Submit application" : "Next"}
          busy={busy}
        />
      </form>
    </PartnerCard>
  );
}
