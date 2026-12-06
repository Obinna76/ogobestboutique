"use client";

import { useState } from "react";
import { Check, Save, ShieldAlert } from "lucide-react";
import { koboToNaira, nairaToKobo } from "@/lib/utils/currency";
import type { StoreSettings } from "@/types/store";

interface AdminSettingsPanelProps {
  settings: StoreSettings;
  onSaveSettings: (partial: Partial<StoreSettings>) => void;
}

export function AdminSettingsPanel({
  settings,
  onSaveSettings,
}: AdminSettingsPanelProps) {
  const [enuguFeeNaira, setEnuguFeeNaira] = useState(
    String(koboToNaira(settings.enuguDeliveryFeeKobo)),
  );
  const [interstateFeeNaira, setInterstateFeeNaira] = useState(
    String(koboToNaira(settings.interstateDeliveryFeeKobo)),
  );
  const [bankName, setBankName] = useState(settings.bankTransfer.bankName);
  const [accountName, setAccountName] = useState(
    settings.bankTransfer.accountName,
  );
  const [accountNumber, setAccountNumber] = useState(
    settings.bankTransfer.accountNumber,
  );
  const [announcement, setAnnouncement] = useState(
    settings.announcementBanner ?? "",
  );
  const [isOpen, setIsOpen] = useState(settings.isStoreOpen);
  const [saved, setSaved] = useState(false);

  function handleSave(event: React.FormEvent) {
    event.preventDefault();
    onSaveSettings({
      enuguDeliveryFeeKobo: nairaToKobo(Math.max(0, Number(enuguFeeNaira) || 0)),
      interstateDeliveryFeeKobo: nairaToKobo(
        Math.max(0, Number(interstateFeeNaira) || 0),
      ),
      bankTransfer: {
        bankName: bankName.trim(),
        accountName: accountName.trim(),
        accountNumber: accountNumber.trim(),
      },
      announcementBanner: announcement.trim() || undefined,
      isStoreOpen: isOpen,
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <form
        onSubmit={handleSave}
        className="space-y-5 rounded-2xl border border-[#ECE8E1] bg-surface p-6 lg:col-span-7"
      >
        <h2 className="font-sans text-base font-bold text-[#111111]">
          Delivery Fees &amp; Bank Transfer Config
        </h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-[#111111]">
              Enugu Metro Delivery (₦)
            </label>
            <input
              type="number"
              min={0}
              value={enuguFeeNaira}
              onChange={(e) => setEnuguFeeNaira(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-3 text-xs text-[#111111]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#111111]">
              Interstate Delivery (₦)
            </label>
            <input
              type="number"
              min={0}
              value={interstateFeeNaira}
              onChange={(e) => setInterstateFeeNaira(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-3 text-xs text-[#111111]"
            />
          </div>
        </div>

        <div className="grid gap-4 border-t border-[#ECE8E1] pt-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold text-[#111111]">
              Bank Name
            </label>
            <input
              type="text"
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-3 text-xs text-[#111111]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#111111]">
              Account Name
            </label>
            <input
              type="text"
              value={accountName}
              onChange={(e) => setAccountName(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-3 text-xs text-[#111111]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#111111]">
              Account Number
            </label>
            <input
              type="text"
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-3 font-mono text-xs text-[#111111]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#111111]">
            Storefront Notice Banner
          </label>
          <input
            type="text"
            value={announcement}
            onChange={(e) => setAnnouncement(e.target.value)}
            className="mt-1.5 h-10 w-full rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-3 text-xs text-[#111111]"
          />
        </div>

        <label className="flex cursor-pointer items-center gap-2.5 text-xs font-semibold text-[#111111]">
          <input
            type="checkbox"
            checked={isOpen}
            onChange={(e) => setIsOpen(e.target.checked)}
            className="h-4 w-4 rounded accent-[#111111]"
          />
          Boutique is open for online orders &amp; Ogbete Market pickup
        </label>

        <div className="flex items-center gap-3 pt-2">
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-full bg-[#111111] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#2A2A2A]"
          >
            <Save className="h-3.5 w-3.5" />
            Save Settings
          </button>
          {saved && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
              <Check className="h-3.5 w-3.5" />
              Saved locally (Firestore sync in Phase 5)
            </span>
          )}
        </div>
      </form>

      <aside className="rounded-2xl border border-[#ECE8E1] bg-surface p-6 lg:col-span-5">
        <h2 className="font-sans text-base font-bold text-[#111111]">
          Connected Services Status
        </h2>
        <p className="mt-1 text-xs text-[#6E6A63]">
          Add your real API keys to <code>.env.local</code> before Phase 5–6
          wiring.
        </p>

        <ul className="mt-5 space-y-3">
          {[
            {
              name: "Firebase Auth & Firestore",
              note: "Admin login, live catalog, atomic orders & tracking",
            },
            {
              name: "Cloudinary Media CDN",
              note: "Signed product uploads & auto WebP/AVIF resizing",
            },
            {
              name: "Paystack Payment Gateway",
              note: "Card, transfer & USSD with webhook verification",
            },
          ].map((service) => (
            <li
              key={service.name}
              className="flex items-start justify-between gap-3 rounded-xl bg-[#F7F5F2] p-3.5"
            >
              <div>
                <p className="text-xs font-bold text-[#111111]">
                  {service.name}
                </p>
                <p className="mt-0.5 text-[11px] text-[#6E6A63]">
                  {service.note}
                </p>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-semibold text-amber-700">
                <ShieldAlert className="h-3 w-3" />
                Placeholder
              </span>
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
