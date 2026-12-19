"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { signOut } from "firebase/auth";
import { CircleUser, LogOut } from "lucide-react";
import { InstallAppButton } from "@/components/partner/InstallAppButton";
import { getClientAuth, isFirebaseClientConfigured } from "@/lib/firebase/client";
import { useAccountStore } from "@/lib/store/account-store";
import { stateName } from "@/lib/constants/nigeria-states";
import { fetchMyRider } from "@/lib/riders/client";
import { fetchMySeller } from "@/lib/sellers/client";
import { fetchMyOfficer } from "@/lib/officers/client";
import { StatusBadge } from "@/components/partner/ui";

type Role = "rider" | "seller" | "collection";

const ROLE_LABEL: Record<Role, string> = {
  rider: "Rider",
  seller: "Seller",
  collection: "Collection officer",
};

/** Name shown on the install button for each workspace. */
const APP_LABEL: Record<Role, string> = {
  rider: "Rider app",
  seller: "Seller app",
  collection: "Collection app",
};

/** Which partner workspace the URL is in, or null for the app's own pages. */
export function partnerRoleFor(pathname: string): Role | null {
  if (pathname.startsWith("/business/rider")) return "rider";
  if (pathname.startsWith("/business/seller")) return "seller";
  if (pathname.startsWith("/business/collection")) return "collection";
  return null;
}

interface ProfileDetails {
  name: string;
  status?: string;
  rows: [string, string | undefined][];
}

/** Each role's own application record, reduced to what the profile shows. */
async function loadProfile(role: Role): Promise<ProfileDetails | null> {
  if (role === "rider") {
    const r = await fetchMyRider();
    if (!r) return null;
    return {
      name: r.name || "Your profile",
      status: r.status ?? "approved",
      rows: [
        ["WhatsApp", r.whatsappNumber ?? r.phone],
        ["State", r.state ? stateName(r.state) : undefined],
        ["Vehicle", r.vehicleType],
        ["Plate number", r.plateNumber],
      ],
    };
  }
  if (role === "seller") {
    const s = await fetchMySeller();
    if (!s) return null;
    return {
      name: s.businessName,
      status: s.status,
      rows: [
        ["WhatsApp", s.whatsappNumber],
        ["State", s.state ? stateName(s.state) : undefined],
        ["Business address", s.businessAddress],
      ],
    };
  }
  const o = await fetchMyOfficer();
  if (!o) return null;
  return {
    name: o.name,
    status: o.status,
    rows: [
      ["WhatsApp", o.whatsappNumber],
      ["Collection centre", stateName(o.state)],
    ],
  };
}

function initialsOf(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "?";
}

/** One top nav for every partner workspace: brand, the role, and a profile icon with the worker's details. */
export function PartnerShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const role = partnerRoleFor(pathname);
  const user = useAccountStore((s) => s.user);
  const status = useAccountStore((s) => s.status);
  const openAuth = useAccountStore((s) => s.openAuth);
  const [open, setOpen] = useState(false);
  const [profile, setProfile] = useState<ProfileDetails | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!role || status !== "signed_in") return;
    let active = true;
    loadProfile(role)
      .then((p) => active && setProfile(p))
      .catch((err: unknown) => active && setProfileError(err instanceof Error ? err.message : "Could not load your details."));
    return () => {
      active = false;
    };
  }, [role, status]);

  // Close the profile menu on outside click or Escape.
  useEffect(() => {
    if (!open) return;
    function onDown(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function handleSignOut() {
    setOpen(false);
    if (isFirebaseClientConfigured()) void signOut(getClientAuth());
  }

  return (
    <div className="min-h-screen bg-[#F7F5F2] text-[#111111]">
      <header className="sticky top-0 z-40 border-b border-[#ECE8E1] bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Link href="/business" className="truncate font-sans text-sm font-extrabold tracking-tight whitespace-nowrap">
              OgoBest <span className="font-medium text-[#6E6A63]">Business</span>
            </Link>
            {role && (
              <span className="hidden rounded-full bg-[#F7F5F2] px-3 py-1 text-[11px] font-semibold text-[#111111] sm:inline">
                {ROLE_LABEL[role]}
              </span>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {role && <InstallAppButton appName={APP_LABEL[role]} />}
            {status === "signed_in" ? (
              <div ref={menuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setOpen((v) => !v)}
                  aria-label="Your profile"
                  aria-expanded={open}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-[#111111] text-white transition hover:bg-[#2A2A2A]"
                >
                  {profile ? (
                    <span className="text-xs font-bold">{initialsOf(profile.name)}</span>
                  ) : (
                    <CircleUser className="h-5 w-5" aria-hidden />
                  )}
                </button>
  
                {open && (
                  <div className="absolute right-0 mt-2 w-72 overflow-hidden rounded-2xl border border-[#ECE8E1] bg-white shadow-xl">
                    <div className="border-b border-[#ECE8E1] bg-[#F7F5F2] px-4 py-4">
                      <p className="font-sans text-sm font-bold">{profile?.name ?? "Your profile"}</p>
                      <p className="mt-0.5 truncate text-[11px] text-[#6E6A63]">{user?.email}</p>
                      {profile?.status && (
                        <div className="mt-2">
                          <StatusBadge status={profile.status} />
                        </div>
                      )}
                    </div>
                    {role && (
                      <div className="border-b border-[#ECE8E1] px-4 py-3">
                        <Link
                          href={`/business/profile/${role}`}
                          onClick={() => setOpen(false)}
                          className="block rounded-full bg-[#111111] px-4 py-2 text-center text-xs font-semibold text-white hover:bg-[#2A2A2A]"
                        >
                          View and edit profile
                        </Link>
                      </div>
                    )}
                    <dl className="space-y-2.5 px-4 py-4 text-xs">
                      {(profile?.rows ?? [])
                        .filter(([, value]) => !!value)
                        .map(([label, value]) => (
                          <div key={label} className="flex justify-between gap-4">
                            <dt className="text-[#6E6A63]">{label}</dt>
                            <dd className="text-right font-medium text-[#111111]">{value}</dd>
                          </div>
                        ))}
                      {profileError && <p className="text-red-700">{profileError}</p>}
                    </dl>
                    <div className="border-t border-[#ECE8E1] px-4 py-3">
                      <button
                        type="button"
                        onClick={handleSignOut}
                        className="flex w-full items-center justify-center gap-2 rounded-full border border-[#111111] px-4 py-2 text-xs font-semibold text-[#111111] hover:bg-[#111111] hover:text-white"
                      >
                        <LogOut className="h-3.5 w-3.5" aria-hidden />
                        Sign out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : status === "signed_out" ? (
              <button
                type="button"
                onClick={() => openAuth("login")}
                className="h-9 shrink-0 whitespace-nowrap rounded-full bg-[#111111] px-4 text-xs font-semibold text-white transition hover:bg-[#2A2A2A]"
              >
                Sign in
              </button>
            ) : null}
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-10">{children}</div>
    </div>
  );
}
