"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Heart, LogOut, PackageSearch, Lock } from "lucide-react";
import { logOut, saveProfileDetails, saveState } from "@/lib/firebase/account";
import { useAccountStore } from "@/lib/store/account-store";
import { StateSelect } from "@/components/account/AuthModal";
import { stateName } from "@/lib/constants/nigeria-states";

const inputClass =
  "mt-1.5 h-11 w-full rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-4 text-sm text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none";
const labelClass = "block text-xs font-semibold text-[#111111]";

function initialsOf(name: string, fallback: string): string {
  const source = name.trim() || fallback;
  return (
    source
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "?"
  );
}

/** The customer's account page: their details, delivery state and account links. */
export function AccountPage() {
  const status = useAccountStore((s) => s.status);
  const user = useAccountStore((s) => s.user);
  const profile = useAccountStore((s) => s.profile);
  const openAuth = useAccountStore((s) => s.openAuth);

  if (status === "loading") {
    return <p className="p-10 text-center text-sm text-[#6E6A63]">Loading your account…</p>;
  }

  if (status === "signed_out" || !user) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-4 py-16 text-center">
        <p className="text-[11px] font-semibold tracking-[0.22em] text-[#6E6A63] uppercase">Your account</p>
        <h1 className="mt-2 font-sans text-2xl font-extrabold text-[#111111]">Sign in to see your details</h1>
        <p className="mt-2 text-sm text-[#6E6A63]">Keep your name, phone and delivery state up to date for faster checkout.</p>
        <button
          type="button"
          onClick={() => openAuth("login")}
          className="mt-6 h-11 rounded-full bg-[#111111] px-6 text-xs font-semibold tracking-wider text-white uppercase hover:bg-[#2A2A2A]"
        >
          Log in
        </button>
      </div>
    );
  }

  // Re-seed the form once when the saved profile first arrives. Later saves keep what the user typed.
  const formKey = `${user.uid}|${profile ? "loaded" : "pending"}`;
  return (
    <SignedInAccount
      key={formKey}
      uid={user.uid}
      email={user.email ?? ""}
      displayName={user.displayName ?? ""}
      profileName={profile?.name ?? ""}
      profilePhone={profile?.phone ?? ""}
      profileWhatsapp={profile?.whatsapp ?? profile?.phone ?? ""}
      profileBusStop={profile?.nearestBusStop ?? ""}
      profileState={profile?.state ?? ""}
      profileAddress={profile?.address ?? ""}
    />
  );
}

function SignedInAccount({
  uid,
  email,
  displayName,
  profileName,
  profilePhone,
  profileWhatsapp,
  profileBusStop,
  profileState,
  profileAddress,
}: {
  uid: string;
  email: string;
  displayName: string;
  profileName: string;
  profilePhone: string;
  profileWhatsapp: string;
  profileBusStop: string;
  profileState: string;
  profileAddress: string;
}) {
  const [name, setName] = useState(profileName || displayName);
  const [phone, setPhone] = useState(profilePhone);
  const [whatsapp, setWhatsapp] = useState(profileWhatsapp);
  const [busStop, setBusStop] = useState(profileBusStop);
  const [address, setAddress] = useState(profileAddress);
  const [state, setStateId] = useState(profileState);
  const [busy, setBusy] = useState<"details" | "state" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function saveDetails(event: FormEvent) {
    event.preventDefault();
    setBusy("details");
    setError(null);
    setNotice(null);
    try {
      // The saved profile is read back from the database, so it is the value the store should hold.
      useAccountStore.setState({ profile: await saveProfileDetails(uid, { name, phone, whatsapp, address, nearestBusStop: busStop }) });
      setNotice("Your details are saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save your details.");
    } finally {
      setBusy(null);
    }
  }

  async function saveDeliveryState() {
    if (!state) {
      setError("Choose your delivery state.");
      return;
    }
    setBusy("state");
    setError(null);
    setNotice(null);
    try {
      await saveState(uid, state);
      const current = useAccountStore.getState().profile;
      useAccountStore.setState({ profile: { name, email, phone, whatsapp, address, nearestBusStop: busStop, ...current, state } });
      setNotice(`Delivery state set to ${stateName(state)}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save your delivery state.");
    } finally {
      setBusy(null);
    }
  }

  const initials = initialsOf(name, email);
  const stateChanged = state !== profileState;
  const detailsChanged =
    name !== (profileName || displayName) || phone !== profilePhone || whatsapp !== profileWhatsapp || address !== profileAddress || busStop !== profileBusStop;

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <section className="flex flex-wrap items-center gap-5 rounded-3xl bg-[#111111] p-6 text-white sm:p-8">
        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-white text-lg font-extrabold text-[#111111]">
          {initials}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold tracking-[0.2em] text-white/60 uppercase">Your account</p>
          <h1 className="mt-1 truncate font-sans text-2xl font-extrabold tracking-tight">{name || "Add your name"}</h1>
          <p className="mt-1 truncate text-sm text-white/70">{email}</p>
        </div>
      </section>

      {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-2.5 text-xs text-red-700">{error}</p>}
      {notice && <p role="status" className="rounded-xl bg-emerald-50 px-4 py-2.5 text-xs text-emerald-700">{notice}</p>}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Personal details */}
        <form onSubmit={saveDetails} className="space-y-5 rounded-2xl border border-[#ECE8E1] bg-white p-6 lg:col-span-2">
          <div>
            <h2 className="font-sans text-base font-bold text-[#111111]">Personal details</h2>
            <p className="mt-1 text-xs text-[#6E6A63]">We use these to contact you about your orders.</p>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <label className={labelClass}>
              Full name
              <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
            </label>
            <label className={labelClass}>
              Phone number
              <input className={inputClass} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="08012345678" autoComplete="tel" inputMode="tel" />
            </label>
            <label className={labelClass}>
              WhatsApp number
              <input className={inputClass} value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="08012345678" inputMode="tel" />
            </label>
          </div>
          <label className={`${labelClass} block`}>
            Delivery address (street and landmark)
            <input
              className={inputClass}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="e.g. 14 Chime Avenue, near the petrol station"
              autoComplete="street-address"
            />
            <span className="mt-1 block text-[11px] font-normal text-[#6E6A63]">Pre-filled at checkout. You can still change it for any order.</span>
          </label>
          <label className={`${labelClass} block`}>
            Nearest bus stop
            <input className={inputClass} value={busStop} onChange={(e) => setBusStop(e.target.value)} placeholder="e.g. Chime Avenue bus stop" />
          </label>
          <div>
            <span className={labelClass}>Email</span>
            <div className="mt-1.5 flex h-11 items-center gap-2 rounded-xl border border-[#ECE8E1] bg-[#F7F5F2] px-4 text-sm text-[#6E6A63]">
              <Lock className="h-3.5 w-3.5" aria-hidden />
              <span className="truncate">{email}</span>
            </div>
            <p className="mt-1 text-[11px] text-[#6E6A63]">Your sign-in email. It cannot be changed here.</p>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={busy !== null || !detailsChanged}
              className="h-11 rounded-full bg-[#111111] px-6 text-xs font-semibold text-white hover:bg-[#2A2A2A] disabled:opacity-40"
            >
              {busy === "details" ? "Saving…" : "Save details"}
            </button>
          </div>
        </form>

        {/* Account links */}
        <aside className="space-y-3">
          <Link href="/track" className="flex items-center justify-between rounded-2xl border border-[#ECE8E1] bg-white px-5 py-4 text-sm font-semibold text-[#111111] hover:border-[#111111]">
            <span className="flex items-center gap-3"><PackageSearch className="h-4 w-4" aria-hidden /> Track an order</span>
            <span aria-hidden>→</span>
          </Link>
          <Link href="/likes" className="flex items-center justify-between rounded-2xl border border-[#ECE8E1] bg-white px-5 py-4 text-sm font-semibold text-[#111111] hover:border-[#111111]">
            <span className="flex items-center gap-3"><Heart className="h-4 w-4 fill-red-600 text-red-600" aria-hidden /> Liked pieces</span>
            <span aria-hidden>→</span>
          </Link>
          <button
            type="button"
            onClick={() => void logOut()}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-[#111111] px-5 py-4 text-sm font-semibold text-[#111111] hover:bg-[#111111] hover:text-white"
          >
            <LogOut className="h-4 w-4" aria-hidden /> Sign out
          </button>
        </aside>

        {/* Delivery state */}
        <section className="space-y-5 rounded-2xl border border-[#ECE8E1] bg-white p-6 lg:col-span-3">
          <div>
            <h2 className="font-sans text-base font-bold text-[#111111]">Delivery state</h2>
            <p className="mt-1 text-xs text-[#6E6A63]">Used for delivery fees and to show products you can get quickly.</p>
          </div>
          <div className="flex flex-wrap items-end gap-4">
            <div className="min-w-[14rem] flex-1">
              <span className={labelClass}>State</span>
              <div className="mt-1.5">
                <StateSelect value={state} onChange={setStateId} />
              </div>
            </div>
            <button
              type="button"
              onClick={saveDeliveryState}
              disabled={busy !== null || !stateChanged}
              className="h-11 rounded-full bg-[#111111] px-6 text-xs font-semibold text-white hover:bg-[#2A2A2A] disabled:opacity-40"
            >
              {busy === "state" ? "Saving…" : "Save state"}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
