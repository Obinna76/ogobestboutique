"use client";

import { useState, type FormEvent } from "react";
import { StateSelect } from "@/components/account/AuthModal";
import { submitRiderApplication } from "@/lib/riders/client";
import { riderApplicationSchema, RIDER_VEHICLES } from "@/lib/riders/schema";
import { aboutYouPartError, EMPTY_ABOUT_YOU } from "@/lib/registration/about-you";
import { useAccountStore } from "@/lib/store/account-store";
import { stateName } from "@/lib/constants/nigeria-states";
import { AboutYouFields, type AboutYouDraft } from "@/components/ui/AboutYouFields";
import { Stepper, StepNav } from "@/components/ui/Stepper";
import { LiveSelfie } from "@/components/ui/LiveSelfie";
import type { SelfieSubmit } from "@/lib/business/selfie-schema";
import { ErrorLine, PartnerCard, inputClass, labelClass } from "@/components/partner/ui";
import type { Rider } from "@/types/store";

const STEPS = [{ title: "Name" }, { title: "Contact" }, { title: "Riding" }, { title: "Plate" }, { title: "Selfie" }, { title: "Review" }];

/** Rider application in short steps, each with only a few fields. The store reviews it before the rider can take deliveries. */
export function RiderApplyForm({ onSubmitted }: { onSubmitted: (rider: Rider) => void }) {
  const accountEmail = useAccountStore((s) => s.user?.email ?? "");
  const [step, setStep] = useState(0);
  const [about, setAbout] = useState<AboutYouDraft>({ ...EMPTY_ABOUT_YOU, email: accountEmail, sameAsPhone: true });
  const [riding, setRiding] = useState({ state: "", vehicleType: "", plateNumber: "" });
  const [confirmed, setConfirmed] = useState(false);
  const [selfie, setSelfie] = useState<SelfieSubmit | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // The email comes from the account, so use it whenever the draft has none yet.
  const aboutValues = { ...about, email: about.email || accountEmail };

  function checkStep(index: number): string | null {
    if (index === 0) return aboutYouPartError(aboutValues, "identity");
    if (index === 1) return aboutYouPartError(aboutValues, "contact");
    if (index === 2) {
      const check = riderApplicationSchema.pick({ state: true, vehicleType: true }).safeParse(riding);
      return check.success ? null : (check.error.issues[0]?.message ?? "Check your riding details.");
    }
    if (index === 3) return null;
    if (index === 4) return selfie ? null : "Take your live selfie to continue.";
    return confirmed ? null : "Please confirm your details are correct.";
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const problem = checkStep(step);
    if (problem) {
      setError(problem);
      return;
    }
    if (step < STEPS.length - 1) {
      setStep(step + 1);
      return;
    }
    void send();
  }

  async function send() {
    if (!selfie) return setError("Take your live selfie to continue.");
    const parsed = riderApplicationSchema.safeParse({
      selfie,
      name: aboutValues.name,
      phone: aboutValues.phone,
      whatsappNumber: aboutValues.whatsappNumber,
      state: riding.state,
      vehicleType: riding.vehicleType,
      plateNumber: riding.plateNumber,
      confirmed: true,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check the form.");
      return;
    }
    setBusy(true);
    try {
      onSubmitted(await submitRiderApplication(parsed.data));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send your application.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-md space-y-6">
      <div>
        <p className="text-[11px] font-semibold tracking-[0.2em] text-[#6E6A63] uppercase">Rider application</p>
        <h1 className="mt-1 font-sans text-2xl font-extrabold tracking-tight text-[#111111]">Ride with OgoBest</h1>
      </div>
      <PartnerCard className="space-y-6 sm:p-7">
        <Stepper steps={STEPS} current={step} />
        <form onSubmit={handleSubmit} className="space-y-6">
          {step === 0 && <AboutYouFields value={aboutValues} onChange={setAbout} part="identity" />}
          {step === 1 && <AboutYouFields value={aboutValues} onChange={setAbout} part="contact" emailLocked />}

          {step === 2 && (
            <div className="space-y-5">
              <div>
                <span className={labelClass}>State you ride in</span>
                <div className="mt-1.5">
                  <StateSelect value={riding.state} onChange={(state) => setRiding({ ...riding, state })} />
                </div>
              </div>
              <label className={labelClass}>
                Vehicle type
                <select className={inputClass} value={riding.vehicleType} onChange={(e) => setRiding({ ...riding, vehicleType: e.target.value })}>
                  <option value="">Choose…</option>
                  {RIDER_VEHICLES.map((v) => (
                    <option key={v} value={v}>
                      {v.charAt(0).toUpperCase() + v.slice(1)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}

          {step === 3 && (
            <label className={labelClass}>
              Plate number (optional)
              <input className={inputClass} value={riding.plateNumber} onChange={(e) => setRiding({ ...riding, plateNumber: e.target.value })} />
            </label>
          )}

          {step === 4 && <LiveSelfie onCaptured={setSelfie} />}

          {step === 5 && (
            <div className="space-y-5">
              <dl className="divide-y divide-[#ECE8E1] rounded-xl border border-[#ECE8E1] text-xs">
                <ReviewRow label="Name" value={aboutValues.name} />
                <ReviewRow label="Phone" value={aboutValues.phone} />
                <ReviewRow label="WhatsApp" value={aboutValues.whatsappNumber} />
                <ReviewRow label="Email" value={aboutValues.email} />
                <ReviewRow label="State" value={riding.state ? stateName(riding.state) : ""} />
                <ReviewRow label="Vehicle" value={riding.vehicleType} />
                <ReviewRow label="Plate number" value={riding.plateNumber} />
              </dl>
              <label className="flex items-start gap-2 text-xs text-[#4D4942]">
                <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#111111]" />
                I confirm these details are correct and I will deliver goods safely and on time.
              </label>
            </div>
          )}

          <ErrorLine message={error} />
          <StepNav
            onBack={step > 0 ? () => { setError(null); setStep(step - 1); } : undefined}
            nextLabel={step === STEPS.length - 1 ? "Send application" : "Next"}
            busy={busy}
          />
        </form>
      </PartnerCard>
    </div>
  );
}

function ReviewRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 px-4 py-2.5">
      <dt className="text-[#6E6A63]">{label}</dt>
      <dd className="text-right font-medium text-[#111111]">{value || "—"}</dd>
    </div>
  );
}
