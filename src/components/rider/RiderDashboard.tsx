"use client";

import { useEffect, useState } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { getClientAuth, isFirebaseClientConfigured } from "@/lib/firebase/client";
import { useAccountStore } from "@/lib/store/account-store";
import { buildWhatsAppUrl, normalizeNigerianWhatsApp } from "@/lib/utils/whatsapp";
import { WhatsAppLink } from "@/components/ui/WhatsAppLink";
import { RiderApplyForm } from "@/components/rider/RiderApplyForm";
import { fetchMyRider } from "@/lib/riders/client";
import { EmptyState, ErrorLine, NoticeLine, PartnerCard, PartnerHeader, Section, StatTile } from "@/components/partner/ui";
import type { Rider } from "@/types/store";

type RiderStatus = "available" | "to_pickup" | "transit" | "out" | "delivered";

interface RiderPackage {
  orderId: string;
  orderCode: string;
  sellerId: string;
  sellerName: string;
  kind: "handover" | "shop";
  items: string[];
  buyerName: string;
  buyerPhone: string;
  buyerState: string;
  address: string;
  note: string;
  shopName?: string;
  shopAddress?: string;
  destState?: string;
  bucketDate?: string;
  company?: string;
  status: RiderStatus;
}

type GateState = "checking" | "rider" | "applicant" | "signed_out";

async function riderFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const user = getClientAuth().currentUser;
  if (!user) throw new Error("Please sign in again.");
  const token = await user.getIdToken();
  const response = await fetch(path, {
    ...init,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, ...(init?.headers ?? {}) },
  });
  const data = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) throw new Error(data.error ?? "Request failed.");
  return data;
}

/** The rider's view: packages handed to them. Only the rider claim can see this. */
export function RiderDashboard() {
  const openAuth = useAccountStore((s) => s.openAuth);
  const [application, setApplication] = useState<Rider | null>(null);
  const [gate, setGate] = useState<GateState>(() => (isFirebaseClientConfigured() ? "checking" : "signed_out"));
  const [packages, setPackages] = useState<RiderPackage[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!isFirebaseClientConfigured()) return;
    return onAuthStateChanged(getClientAuth(), async (user) => {
      if (!user) {
        setGate("signed_out");
        return;
      }
      const result = await user.getIdTokenResult(true);
      if (result.claims.rider === true) {
        setGate("rider");
        return;
      }
      // Not a rider yet: show the application, or its status if already sent.
      setApplication(await fetchMyRider().catch(() => null));
      setGate("applicant");
    });
  }, []);

  async function load() {
    try {
      const data = await riderFetch<{ packages: RiderPackage[] }>("/api/rider/packages");
      setPackages(data.packages);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load your deliveries.");
    }
  }

  // Load the rider’s packages once the rider claim is confirmed.
  useEffect(() => {
    if (gate !== "rider") return;
    let active = true;
    riderFetch<{ packages: RiderPackage[] }>("/api/rider/packages")
      .then((data) => {
        if (active) setPackages(data.packages);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : "Could not load your deliveries.");
      });
    return () => {
      active = false;
    };
  }, [gate]);

  async function act(key: string, path: string, body: unknown, done: string) {
    setBusy(key);
    setError(null);
    setNotice(null);
    try {
      await riderFetch(path, { method: "POST", body: JSON.stringify(body) });
      setNotice(done);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update this delivery.");
    } finally {
      setBusy(null);
    }
  }

  // Packages in this rider’s state that no rider has accepted yet.
  const available = packages.filter((p) => p.status === "available");
  const toPickup = packages.filter((p) => p.status === "to_pickup");
  const inTransit = packages.filter((p) => p.status === "transit");
  const out = packages.filter((p) => p.status === "out");
  const delivered = packages.filter((p) => p.status === "delivered");

  if (gate === "checking") return <p className="p-8 text-sm text-[#6E6A63]">Checking your access…</p>;

  if (gate === "applicant") {
    if (!application) {
      return <RiderApplyForm onSubmitted={(rider) => setApplication(rider)} />;
    }
    const message =
      application.status === "rejected"
        ? "Your rider application was not approved. Contact the store for more information."
        : application.status === "approved"
          ? "Your application is approved. Sign out and sign back in to open your deliveries."
          : "Your application is under review. We will tell you when you are approved.";
    return (
      <PartnerCard className="mx-auto max-w-md p-8 text-center">
        <h1 className="font-sans text-xl font-bold text-[#111111]">Rider application</h1>
        <p className="mt-2 text-sm text-[#6E6A63]">{message}</p>
      </PartnerCard>
    );
  }

  if (gate !== "rider") {
    return (
      <PartnerCard className="mx-auto max-w-md p-8 text-center">
        <h1 className="font-sans text-xl font-bold text-[#111111]">Rider deliveries</h1>
        <p className="mt-2 text-sm text-[#6E6A63]">
          {"Sign in to apply to ride, or to see your deliveries if you are a rider."}
        </p>
        {gate === "signed_out" ? (
          <button
            type="button"
            onClick={() => openAuth()}
            className="mt-6 h-11 rounded-full bg-[#111111] px-6 text-xs font-semibold text-white"
          >
            Sign in
          </button>
        ) : (
          <button
            type="button"
            onClick={() => isFirebaseClientConfigured() && signOut(getClientAuth())}
            className="mt-6 h-11 rounded-full border border-[#111111] px-6 text-xs font-semibold text-[#111111]"
          >
            Sign out
          </button>
        )}
      </PartnerCard>
    );
  }

  return (
    <div className="space-y-6">
      <PartnerHeader
        eyebrow="Rider workspace"
        title="Your deliveries"
        subtitle="Accept packages in your state, collect from shops, and mark each delivery when it reaches the buyer."
      >
        <StatTile label="Available" value={available.length} tone={available.length > 0 ? "alert" : "default"} />
        <StatTile label="To pick up" value={toPickup.length} />
        <StatTile label="On the way" value={inTransit.length + out.length} />
        <StatTile label="Delivered" value={delivered.length} />
      </PartnerHeader>
      <ErrorLine message={error} />
      <NoticeLine message={notice} />

      <Section title={`Available in your state (${available.length})`}>
        {available.length === 0 && <Empty text="No deliveries waiting to be accepted." />}
        {available.map((p) => (
          <PackageRow
            key={`${p.orderId}:${p.sellerId}`}
            pkg={p}
            actionLabel={p.kind === "shop" ? "Accept pickup" : "Accept delivery"}
            busy={busy === `acc:${p.orderId}:${p.sellerId}`}
            disabled={busy !== null}
            onAction={() =>
              act(
                `acc:${p.orderId}:${p.sellerId}`,
                "/api/rider/accept",
                { orderId: p.orderId, sellerId: p.sellerId, kind: p.kind },
                p.kind === "shop"
                  ? `${p.orderCode} is yours. Collect it from ${p.shopName ?? "the shop"}.`
                  : `${p.orderCode} is yours. Pick it up from the bus company.`,
              )
            }
          />
        ))}
      </Section>

      <Section title={`Go to the shop (${toPickup.length})`}>
        {toPickup.length === 0 && <Empty text="No shop pickups waiting for you." />}
        {toPickup.map((p) => (
          <PackageRow
            key={`${p.orderId}:${p.sellerId}`}
            pkg={p}
            actionLabel="Picked up from shop"
            busy={busy === `pick:${p.orderId}:${p.sellerId}`}
            disabled={busy !== null}
            onAction={() => act(`pick:${p.orderId}:${p.sellerId}`, "/api/rider/shop-pickup", { orderId: p.orderId, sellerId: p.sellerId }, `${p.orderCode} is picked up. It is now on the way to the buyer.`)}
          />
        ))}
      </Section>

      <Section title={`Accepted, on the way (${inTransit.length})`}>
        {inTransit.length === 0 && <Empty text="No packages in transit." />}
        {inTransit.map((p) => (
          <PackageRow
            key={`${p.orderId}:${p.sellerId}`}
            pkg={p}
            actionLabel="Out for delivery"
            busy={busy === `out:${p.orderId}:${p.sellerId}`}
            disabled={busy !== null}
            onAction={() => act(`out:${p.orderId}:${p.sellerId}`, "/api/rider/out-for-delivery", { orderId: p.orderId, sellerId: p.sellerId }, `${p.orderCode} is out for delivery.`)}
          />
        ))}
      </Section>

      <Section title={`Out for delivery (${out.length})`}>
        {out.length === 0 && <Empty text="Nothing out for delivery." />}
        {out.map((p) => (
          <PackageRow
            key={`${p.orderId}:${p.sellerId}`}
            pkg={p}
            actionLabel="Delivered"
            busy={busy === `done:${p.orderId}:${p.sellerId}`}
            disabled={busy !== null}
            onAction={() => act(`done:${p.orderId}:${p.sellerId}`, "/api/rider/delivered", { orderId: p.orderId, sellerId: p.sellerId }, `${p.orderCode} is delivered.`)}
          />
        ))}
      </Section>

      <Section title={`Delivered (${delivered.length})`}>
        {delivered.length === 0 && <Empty text="No delivered packages yet." />}
        {delivered.map((p) => (
          <PackageRow key={`${p.orderId}:${p.sellerId}`} pkg={p} />
        ))}
      </Section>
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return <EmptyState text={text} />;
}

function PackageRow({
  pkg,
  actionLabel,
  busy,
  disabled,
  onAction,
}: {
  pkg: RiderPackage;
  actionLabel?: string;
  busy?: boolean;
  disabled?: boolean;
  onAction?: () => void;
}) {
  const buyerWa = normalizeNigerianWhatsApp(pkg.buyerPhone);
  const waHref = buyerWa
    ? buildWhatsAppUrl(`Hello ${pkg.buyerName}, this is OgoBest Boutique delivering your order ${pkg.orderCode}.`, buyerWa)
    : null;
  // Shop packages show buyer details only after a rider has accepted them.
  const buyerHidden = pkg.kind === "shop" && !pkg.buyerName;
  return (
    <PartnerCard>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[#111111]">
            {pkg.orderCode} • {pkg.sellerName}
          </p>
          {pkg.kind === "shop" && (
            <p className="text-xs font-semibold text-[#111111]">
              Pick up from {pkg.shopName}
              {pkg.shopAddress ? `, ${pkg.shopAddress}` : ""}
            </p>
          )}
          {buyerHidden ? (
            <p className="text-xs text-[#6E6A63]">Buyer details are shown after you accept.</p>
          ) : (
            <>
              <p className="text-xs text-[#111111]">Buyer: {pkg.buyerName}</p>
              <p className="text-xs text-[#6E6A63]">
                {pkg.address || "No address"}, {pkg.buyerState}
              </p>
              {pkg.note && <p className="mt-1 text-xs font-semibold text-[#111111]">Note: {pkg.note}</p>}
            </>
          )}
          <p className="text-[11px] text-[#6E6A63]">{pkg.items.join(", ")}</p>
        </div>
        {actionLabel && onAction && (
          <button
            type="button"
            onClick={onAction}
            disabled={disabled}
            className="shrink-0 rounded-full border border-[#111111] px-3 py-1.5 text-[11px] font-semibold text-[#111111] hover:bg-[#111111] hover:text-white disabled:opacity-40"
          >
            {busy ? "Saving…" : actionLabel}
          </button>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {!buyerHidden && pkg.buyerPhone && (
          <a href={`tel:${pkg.buyerPhone.replace(/\s/g, "")}`} className="rounded-full border border-[#DED9D0] px-3 py-1.5 text-xs font-semibold text-[#111111]">
            Call {pkg.buyerPhone}
          </a>
        )}
        {!buyerHidden && <WhatsAppLink href={waHref} />}
      </div>
    </PartnerCard>
  );
}
