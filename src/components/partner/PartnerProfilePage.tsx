"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { Lock } from "lucide-react";
import { useAccountStore } from "@/lib/store/account-store";
import { fetchMyRider, updateMyRider } from "@/lib/riders/client";
import { fetchMySeller, updateMySeller } from "@/lib/sellers/client";
import { fetchMyOfficer, updateMyOfficer } from "@/lib/officers/client";
import { RIDER_VEHICLES } from "@/lib/riders/schema";
import { stateName } from "@/lib/constants/nigeria-states";
import type { CollectionOfficer, PayoutBankAccount, Rider, Seller } from "@/types/store";
import { PayoutAccountCard, PayoutAccountPrompt } from "@/components/partner/PayoutAccountCard";
import { PayoutHistory } from "@/components/partner/PayoutHistory";
import { ErrorLine, NoticeLine, PartnerCard, PartnerHeader, StatusBadge, inputClass, labelClass } from "@/components/partner/ui";

export type PartnerRole = "rider" | "seller" | "collection";

const ROLE_TITLE: Record<PartnerRole, string> = {
  rider: "Rider profile",
  seller: "Seller profile",
  collection: "Collection officer profile",
};

type WorkerRecord = Rider | Seller | CollectionOfficer;

interface FieldDef {
  key: string;
  label: string;
  type?: "text" | "select";
  options?: string[];
  placeholder?: string;
  wide?: boolean;
}

interface Described {
  name: string;
  status: string;
  email: string;
  values: Record<string, string>;
  fields: FieldDef[];
  locked: { label: string; value: string | undefined }[];
  lockNote: string;
}

function describe(role: PartnerRole, record: WorkerRecord): Described {
  if (role === "rider") {
    const r = record as Rider;
    return {
      name: r.name,
      status: r.status ?? "approved",
      email: r.email,
      values: {
        name: r.name ?? "",
        phone: r.phone ?? "",
        whatsappNumber: r.whatsappNumber ?? r.phone ?? "",
        vehicleType: r.vehicleType ?? "",
        plateNumber: r.plateNumber ?? "",
      },
      fields: [
        { key: "name", label: "Full name", wide: true },
        { key: "phone", label: "Phone number", placeholder: "08012345678" },
        { key: "whatsappNumber", label: "WhatsApp number", placeholder: "08012345678" },
        { key: "vehicleType", label: "Vehicle", type: "select", options: [...RIDER_VEHICLES] },
        { key: "plateNumber", label: "Plate number (optional)" },
      ],
      locked: [{ label: "Delivery state", value: r.state ? stateName(r.state) : undefined }],
      lockNote: "Your delivery state is set by the store. Contact the store to change it.",
    };
  }
  if (role === "seller") {
    const s = record as Seller;
    return {
      name: s.businessName,
      status: s.status,
      email: s.email,
      values: {
        businessName: s.businessName ?? "",
        businessAddress: s.businessAddress ?? "",
        phone: s.phone ?? "",
        whatsappNumber: s.whatsappNumber ?? "",
      },
      fields: [
        { key: "businessName", label: "Business name", wide: true },
        { key: "businessAddress", label: "Business address", wide: true },
        { key: "phone", label: "Phone number", placeholder: "08012345678" },
        { key: "whatsappNumber", label: "WhatsApp number", placeholder: "08012345678" },
      ],
      locked: [
        { label: "Delivery state", value: s.state ? stateName(s.state) : undefined },
      ],
      lockNote: "Your business state is set by the store. Contact the store to change it.",
    };
  }
  const o = record as CollectionOfficer;
  return {
    name: o.name,
    status: o.status,
    email: o.email,
    values: { name: o.name ?? "", phone: o.phone ?? "", whatsappNumber: o.whatsappNumber ?? "" },
    fields: [
      { key: "name", label: "Full name", wide: true },
      { key: "phone", label: "Phone number", placeholder: "08012345678" },
      { key: "whatsappNumber", label: "WhatsApp number", placeholder: "08012345678" },
    ],
    locked: [{ label: "Collection centre", value: stateName(o.state) }],
    lockNote: "Your collection centre is assigned by the store. Contact the store to change it.",
  };
}

async function loadRecord(role: PartnerRole): Promise<WorkerRecord | null> {
  if (role === "rider") return fetchMyRider();
  if (role === "seller") return fetchMySeller();
  return fetchMyOfficer();
}

async function saveRecord(role: PartnerRole, values: Record<string, string>): Promise<WorkerRecord> {
  if (role === "rider") {
    return updateMyRider({
      name: values.name,
      phone: values.phone,
      whatsappNumber: values.whatsappNumber,
      vehicleType: values.vehicleType as "bike" | "car" | "van" | "bus",
      plateNumber: values.plateNumber,
    });
  }
  if (role === "seller") {
    return updateMySeller({
      businessName: values.businessName,
      businessAddress: values.businessAddress,
      phone: values.phone,
      whatsappNumber: values.whatsappNumber,
    });
  }
  return updateMyOfficer({ name: values.name, phone: values.phone, whatsappNumber: values.whatsappNumber });
}

/** A worker's own profile: editable details on the left, locked store-managed details on the right. */
export function PartnerProfilePage({ role }: { role: PartnerRole }) {
  const status = useAccountStore((s) => s.status);
  const openAuth = useAccountStore((s) => s.openAuth);
  const [record, setRecord] = useState<WorkerRecord | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (status !== "signed_in") return;
    let active = true;
    loadRecord(role)
      .then((r) => {
        if (!active) return;
        setRecord(r);
        if (r) setValues(describe(role, r).values);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : "Could not load your profile.");
      })
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [role, status]);

  if (status === "signed_out") {
    return (
      <PartnerCard className="mx-auto max-w-md text-center">
        <p className="text-sm text-[#4D4942]">Sign in to see and edit your profile.</p>
        <button type="button" onClick={() => openAuth()} className="mt-5 h-11 rounded-full bg-[#111111] px-6 text-xs font-semibold text-white">
          Sign in
        </button>
      </PartnerCard>
    );
  }

  if (!loaded) return <p className="p-8 text-center text-sm text-[#6E6A63]">Loading your profile…</p>;

  if (!record) {
    return (
      <PartnerCard className="mx-auto max-w-md space-y-3 text-center">
        <p className="font-sans text-base font-bold">No {ROLE_TITLE[role].replace(" profile", "").toLowerCase()} record yet</p>
        <p className="text-sm text-[#4D4942]">{error ?? "Apply first, then your profile will appear here."}</p>
        <Link href={`/business/${role === "collection" ? "collection" : role}`} className="inline-flex h-10 items-center rounded-full bg-[#111111] px-5 text-xs font-semibold text-white">
          Go to application
        </Link>
      </PartnerCard>
    );
  }

  const described = describe(role, record);
  const original = described.values;

  function onBankSaved(bank: PayoutBankAccount) {
    setRecord((prev) => (prev ? ({ ...prev, bank } as WorkerRecord) : prev));
  }
  const changed = Object.keys(original).some((k) => (values[k] ?? "") !== (original[k] ?? ""));

  async function handleSave(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const saved = await saveRecord(role, values);
      setRecord(saved);
      setValues(describe(role, saved).values);
      setNotice("Your profile is saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save your profile.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <PartnerHeader eyebrow={ROLE_TITLE[role]} title={described.name || "Your details"} subtitle={described.email}>
        <div className="col-span-2 flex items-center gap-2 sm:col-span-4">
          <StatusBadge status={described.status} />
        </div>
      </PartnerHeader>

      <ErrorLine message={error} />
      <NoticeLine message={notice} />

      {(role === "seller" || role === "rider") && (
        <>
          <PayoutAccountPrompt bank={(record as Rider | Seller).bank} onSaved={onBankSaved} />
          <PayoutAccountCard bank={(record as Rider | Seller).bank} onSaved={onBankSaved} />
          <PayoutHistory />
        </>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <form onSubmit={handleSave} className="space-y-5 lg:col-span-2">
          <PartnerCard className="space-y-5 sm:p-6">
            <div>
              <h2 className="font-sans text-base font-bold text-[#111111]">Your details</h2>
              <p className="mt-1 text-xs text-[#6E6A63]">Changes show on your profile straight away.</p>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              {described.fields.map((field) => (
                <label key={field.key} className={`${labelClass} ${field.wide ? "sm:col-span-2" : ""}`}>
                  {field.label}
                  {field.type === "select" ? (
                    <select className={inputClass} value={values[field.key] ?? ""} onChange={(e) => setValues({ ...values, [field.key]: e.target.value })}>
                      <option value="">Choose…</option>
                      {(field.options ?? []).map((o) => (
                        <option key={o} value={o}>
                          {o.charAt(0).toUpperCase() + o.slice(1)}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      className={inputClass}
                      value={values[field.key] ?? ""}
                      placeholder={field.placeholder}
                      onChange={(e) => setValues({ ...values, [field.key]: e.target.value })}
                    />
                  )}
                </label>
              ))}
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={busy || !changed}
                className="h-11 rounded-full bg-[#111111] px-6 text-xs font-semibold text-white hover:bg-[#2A2A2A] disabled:opacity-40"
              >
                {busy ? "Saving…" : "Save changes"}
              </button>
            </div>
          </PartnerCard>
        </form>

        <PartnerCard className="space-y-4 sm:p-6">
          <div className="flex items-center gap-2">
            <Lock className="h-3.5 w-3.5 text-[#6E6A63]" aria-hidden />
            <h2 className="font-sans text-base font-bold text-[#111111]">Managed by the store</h2>
          </div>
          <dl className="space-y-3 text-xs">
            <div className="flex justify-between gap-3">
              <dt className="text-[#6E6A63]">Email</dt>
              <dd className="truncate font-medium text-[#111111]">{described.email}</dd>
            </div>
            {described.locked
              .filter((row) => !!row.value)
              .map((row) => (
                <div key={row.label} className="flex justify-between gap-3">
                  <dt className="text-[#6E6A63]">{row.label}</dt>
                  <dd className="text-right font-medium text-[#111111]">{row.value}</dd>
                </div>
              ))}
          </dl>
          <p className="rounded-xl bg-[#F7F5F2] px-3 py-2.5 text-[11px] text-[#4D4942]">{described.lockNote}</p>
        </PartnerCard>
      </div>
    </div>
  );
}
