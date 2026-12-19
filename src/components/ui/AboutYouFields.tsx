"use client";

import { inputClass, labelClass } from "@/components/partner/ui";
import type { AboutYouInput } from "@/lib/registration/about-you";

export interface AboutYouDraft extends AboutYouInput {
  /** When true, the WhatsApp number follows the phone number. */
  sameAsPhone: boolean;
}

/**
 * About-you fields, in short steps so each card stays small:
 * - "identity": full name and phone (customer sign-up, collection officer).
 * - "reach": phone, WhatsApp and email, with no name (seller and rider; the name comes from the bank account).
 * - "contact": WhatsApp and email (customer sign-up).
 */
export function AboutYouFields({
  value,
  onChange,
  part,
  emailLocked = false,
}: {
  value: AboutYouDraft;
  onChange: (next: AboutYouDraft) => void;
  part: "identity" | "reach" | "contact";
  /** Signed-in workers already have an email on their account, so it is shown, not typed. */
  emailLocked?: boolean;
}) {
  function setPhone(phone: string) {
    onChange({ ...value, phone, whatsappNumber: value.sameAsPhone ? phone : value.whatsappNumber });
  }

  function setSameAsPhone(sameAsPhone: boolean) {
    onChange({ ...value, sameAsPhone, whatsappNumber: sameAsPhone ? value.phone : value.whatsappNumber });
  }

  const phoneField = (
    <label className={labelClass}>
      Phone number
      <input
        className={inputClass}
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        placeholder="08012345678"
        value={value.phone}
        onChange={(e) => setPhone(e.target.value)}
      />
    </label>
  );

  const contactFields = (
    <>
      <div>
        <label className="flex items-center gap-2 text-xs text-[#4D4942]">
          <input
            type="checkbox"
            checked={value.sameAsPhone}
            onChange={(e) => setSameAsPhone(e.target.checked)}
            className="h-4 w-4 accent-[#111111]"
          />
          My WhatsApp number is the same as my phone
        </label>
        <label className={`${labelClass} mt-3 block`}>
          WhatsApp number
          <input
            className={inputClass}
            type="tel"
            inputMode="tel"
            placeholder="08012345678"
            value={value.sameAsPhone ? value.phone : value.whatsappNumber}
            disabled={value.sameAsPhone}
            onChange={(e) => onChange({ ...value, whatsappNumber: e.target.value })}
          />
        </label>
      </div>

      <label className={labelClass}>
        Email
        <input
          className={`${inputClass} ${emailLocked ? "text-[#6E6A63]" : ""}`}
          type="email"
          autoComplete="email"
          value={value.email}
          readOnly={emailLocked}
          onChange={(e) => onChange({ ...value, email: e.target.value })}
        />
        {emailLocked && <span className="mt-1 block text-[11px] font-normal text-[#6E6A63]">This is the email on your account.</span>}
      </label>
    </>
  );

  if (part === "identity") {
    return (
      <div className="space-y-5">
        <label className={labelClass}>
          Full name
          <input
            className={inputClass}
            value={value.name}
            autoComplete="name"
            onChange={(e) => onChange({ ...value, name: e.target.value })}
          />
        </label>
        {phoneField}
      </div>
    );
  }

  if (part === "reach") {
    return (
      <div className="space-y-5">
        {phoneField}
        {contactFields}
      </div>
    );
  }

  return <div className="space-y-5">{contactFields}</div>;
}
