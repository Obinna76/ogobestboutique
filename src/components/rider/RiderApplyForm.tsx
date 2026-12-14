"use client";

import { useState, type FormEvent } from "react";
import { StateSelect } from "@/components/account/AuthModal";
import { submitRiderApplication } from "@/lib/riders/client";
import { riderApplicationSchema, RIDER_VEHICLES } from "@/lib/riders/schema";
import type { Rider } from "@/types/store";

const inputClass =
  "mt-1.5 h-11 w-full rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-4 text-sm text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none";
const labelClass = "block text-xs font-semibold text-[#111111]";

/** Rider application: the same kind of form as the seller application. The admin approves it. */
export function RiderApplyForm({ onSubmitted }: { onSubmitted: (rider: Rider) => void }) {
  const [name, setName] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [state, setState] = useState("");
  const [vehicleType, setVehicleType] = useState("");
  const [plateNumber, setPlateNumber] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const parsed = riderApplicationSchema.safeParse({
      name,
      whatsappNumber,
      state,
      vehicleType,
      plateNumber,
      confirmed: confirmed ? true : undefined,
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
    <form onSubmit={handleSubmit} className="mx-auto max-w-xl space-y-5 rounded-3xl border border-[#ECE8E1] bg-surface p-7 sm:p-9">
      <div>
        <h1 className="font-sans text-2xl font-extrabold tracking-tight text-[#111111]">Ride with OgoBest</h1>
        <p className="mt-2 text-sm text-[#6E6A63]">Apply to deliver orders. The store reviews every application before you can take deliveries.</p>
      </div>

      <label className={labelClass}>
        Full name
        <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <label className={labelClass}>
        WhatsApp number
        <input className={inputClass} value={whatsappNumber} onChange={(e) => setWhatsappNumber(e.target.value)} placeholder="08012345678" />
      </label>
      <div>
        <span className={labelClass}>State you ride in</span>
        <div className="mt-1.5">
          <StateSelect value={state} onChange={setState} />
        </div>
      </div>
      <label className={labelClass}>
        Vehicle type
        <select className={inputClass} value={vehicleType} onChange={(e) => setVehicleType(e.target.value)}>
          <option value="">Choose…</option>
          {RIDER_VEHICLES.map((v) => (
            <option key={v} value={v}>
              {v.charAt(0).toUpperCase() + v.slice(1)}
            </option>
          ))}
        </select>
      </label>
      <label className={labelClass}>
        Plate number (optional)
        <input className={inputClass} value={plateNumber} onChange={(e) => setPlateNumber(e.target.value)} />
      </label>

      <label className="flex items-start gap-2 text-xs text-[#4D4942]">
        <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="mt-0.5" />
        I confirm these details are correct and I will deliver goods safely and on time.
      </label>

      {error && (
        <p role="alert" className="text-xs text-red-700">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={busy}
        className="h-11 w-full rounded-full bg-[#111111] text-xs font-semibold tracking-wider text-white uppercase disabled:opacity-50"
      >
        {busy ? "Sending…" : "Send application"}
      </button>
    </form>
  );
}
