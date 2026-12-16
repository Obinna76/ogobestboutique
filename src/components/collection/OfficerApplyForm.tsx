"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { StateSelect } from "@/components/account/AuthModal";
import { submitOfficerApplication } from "@/lib/officers/client";
import { officerApplicationSchema } from "@/lib/officers/schema";
import { aboutYouPartError, EMPTY_ABOUT_YOU } from "@/lib/registration/about-you";
import { useAccountStore } from "@/lib/store/account-store";
import { AboutYouFields, type AboutYouDraft } from "@/components/ui/AboutYouFields";
import { Stepper, StepNav } from "@/components/ui/Stepper";
import { LiveSelfie } from "@/components/ui/LiveSelfie";
import type { SelfieSubmit } from "@/lib/business/selfie-schema";
import { ErrorLine, PartnerCard, labelClass } from "@/components/partner/ui";
import type { CollectionOfficer } from "@/types/store";

const STEPS = [{ title: "Name" }, { title: "Contact" }, { title: "Centre" }, { title: "Selfie" }];

/** Collection officer application in three short steps. The admin approves it before the officer can open the centre. */
export function OfficerApplyForm({ onSubmitted }: { onSubmitted: (officer: CollectionOfficer) => void }) {
  const accountEmail = useAccountStore((s) => s.user?.email ?? "");
  const [step, setStep] = useState(0);
  const [about, setAbout] = useState<AboutYouDraft>({ ...EMPTY_ABOUT_YOU, email: accountEmail, sameAsPhone: true });
  const [state, setState] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [selfie, setSelfie] = useState<SelfieSubmit | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const aboutValues = { ...about, email: about.email || accountEmail };

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (step === 0 || step === 1) {
      const problem = aboutYouPartError(aboutValues, step === 0 ? "identity" : "contact");
      if (problem) return setError(problem);
      setStep(step + 1);
      return;
    }
    if (!state) return setError("Choose the state whose collection centre you will run.");
    if (!confirmed) return setError("Please confirm your details are correct.");
    if (step === 2) return setStep(3);
    if (!selfie) return setError("Take your live selfie to continue.");
    void send();
  }

  async function send() {
    const parsed = officerApplicationSchema.safeParse({
      selfie,
      name: aboutValues.name,
      phone: aboutValues.phone,
      whatsappNumber: aboutValues.whatsappNumber,
      state,
      confirmed: true,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check the form.");
      return;
    }
    setBusy(true);
    try {
      onSubmitted(await submitOfficerApplication(parsed.data));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send your application.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <PartnerCard className="mx-auto max-w-md space-y-6 sm:p-8">
      <Stepper steps={STEPS} current={step} />
      <form onSubmit={handleSubmit} className="space-y-6">
        {step === 0 && <AboutYouFields value={aboutValues} onChange={setAbout} part="identity" />}
        {step === 1 && <AboutYouFields value={aboutValues} onChange={setAbout} part="contact" emailLocked />}

        {step === 2 && (
          <div className="space-y-5">
            <div>
              <span className={labelClass}>State whose collection centre you run</span>
              <div className="mt-1.5">
                <StateSelect value={state} onChange={setState} />
              </div>
            </div>
            <label className="flex items-start gap-2 text-xs text-[#4D4942]">
              <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#111111]" />
              I confirm these details are correct and I will handle goods for this state responsibly.
            </label>
            <p className="text-center text-[11px] text-[#6E6A63]">
              Riders and sellers have their own pages. <Link href="/business" className="font-semibold underline">See all partner pages</Link>
            </p>
          </div>
        )}

        {step === 3 && <LiveSelfie onCaptured={setSelfie} />}

        <ErrorLine message={error} />
        <StepNav
          onBack={step > 0 ? () => { setError(null); setStep(step - 1); } : undefined}
          nextLabel={step === STEPS.length - 1 ? "Send application" : "Next"}
          busy={busy}
        />
      </form>
    </PartnerCard>
  );
}
