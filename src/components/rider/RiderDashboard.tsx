"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { getClientAuth, isFirebaseClientConfigured } from "@/lib/firebase/client";
import { useAccountStore } from "@/lib/store/account-store";
import { buildWhatsAppUrl, normalizeNigerianWhatsApp } from "@/lib/utils/whatsapp";
import { WhatsAppLink } from "@/components/ui/WhatsAppLink";
import { RiderApplyForm } from "@/components/rider/RiderApplyForm";
import { TrackingCard } from "@/components/ui/TrackingCard";
import {
  bucketHref,
  currentPosition,
  deliveryHref,
  groupBuckets,
  isActive,
  riderFetch,
  statusLabel,
  type RiderBucket,
  type RiderPackage,
} from "@/components/rider/rider-model";
import { fetchMyRider } from "@/lib/riders/client";
import { useRouter } from "next/navigation";
import { PayoutAccountPrompt } from "@/components/partner/PayoutAccountCard";
import { EmptyState, ErrorLine, NoticeLine, PartnerCard, PartnerHeader, Section, StatTile } from "@/components/partner/ui";
import { RiderHome, type RiderTab } from "@/components/rider/RiderHome";
import { RIDER_SECTION_TITLES, riderSectionHref, type RiderSectionKey } from "@/components/rider/rider-sections";
import type { Rider } from "@/types/store";
import { ChevronRight } from "lucide-react";

/** Which screen of the rider workspace to show. */
export type RiderView =
  | { kind: "list" }
  | { kind: "section"; section: RiderSectionKey }
  | { kind: "bucket"; bucketKey: string }
  | { kind: "delivery"; orderId: string; sellerId: string };

type GateState = "checking" | "rider" | "applicant" | "signed_out";

/** The rider's workspace: buckets and single deliveries, with a bucket page and a delivery page under it. */
export function RiderDashboard({ view = { kind: "list" } }: { view?: RiderView }) {
  const openAuth = useAccountStore((s) => s.openAuth);
  const profileName = useAccountStore((s) => s.profile?.name ?? "");
  const [application, setApplication] = useState<Rider | null>(null);
  const [gate, setGate] = useState<GateState>(() => (isFirebaseClientConfigured() ? "checking" : "signed_out"));
  const [packages, setPackages] = useState<RiderPackage[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [tab, setTab] = useState<RiderTab>("home");
  const [riderRecord, setRiderRecord] = useState<Rider | null>(null);
  const router = useRouter();

  // The approved rider's record, for the payout-account pop-up.
  useEffect(() => {
    if (gate !== "rider") return;
    let active = true;
    fetchMyRider()
      .then((rider) => {
        if (active) setRiderRecord(rider);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [gate]);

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

  // Load the rider's packages once the rider claim is confirmed.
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

  async function load() {
    try {
      const data = await riderFetch<{ packages: RiderPackage[] }>("/api/rider/packages");
      setPackages(data.packages);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load your deliveries.");
    }
  }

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

  /** Accepts every package still open in a bucket. Each one is accepted separately, so a taken package is skipped. */
  async function acceptBucket(bucket: RiderBucket) {
    const open = bucket.packages.filter((p) => p.status === "available");
    setBusy(`bucket:${bucket.key}`);
    setError(null);
    setNotice(null);
    let accepted = 0;
    let failure: string | null = null;
    for (const pkg of open) {
      try {
        await riderFetch("/api/rider/accept", {
          method: "POST",
          body: JSON.stringify({ orderId: pkg.orderId, sellerId: pkg.sellerId, kind: "handover" }),
        });
        accepted += 1;
      } catch (err) {
        failure = err instanceof Error ? err.message : "Could not accept a delivery in this bucket.";
      }
    }
    await load();
    setBusy(null);
    if (accepted > 0) setNotice(`You accepted ${accepted} ${accepted === 1 ? "delivery" : "deliveries"} from ${bucket.company}.`);
    if (failure) setError(failure);
  }

  const buckets = useMemo(() => {
    const interstate = packages.filter((p) => p.kind === "handover");
    return groupBuckets(interstate);
  }, [packages]);

  const availableBuckets = buckets.filter((b) => b.packages.some((p) => p.status === "available"));
  const myBuckets = buckets.filter((b) => b.packages.some((p) => p.status !== "available" && p.status !== "delivered"));
  const availableShop = packages.filter((p) => p.kind === "shop" && p.status === "available");
  const myShop = packages.filter((p) => p.kind === "shop" && (p.status === "to_pickup" || p.status === "transit" || p.status === "out"));
  const delivered = packages.filter((p) => p.status === "delivered");
  const sectionCounts: Record<RiderSectionKey, number> = {
    "buckets-waiting": availableBuckets.length,
    "singles-waiting": availableShop.length,
    "my-buckets": myBuckets.length,
    "my-singles": myShop.length,
    delivered: delivered.length,
  };

  if (gate === "checking") return <p className="p-8 text-sm text-[#6E6A63]">Checking your access…</p>;

  if (gate === "applicant") {
    if (!application) {
      return (
        <RiderApplyForm
          onSubmitted={(rider) => {
            setApplication(rider);
            // After registration the rider lands on Settings, where the payout account lives.
            router.push("/business/profile/rider");
          }}
        />
      );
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

  const shell = (children: ReactNode) => (
    <div className="space-y-6">
      {riderRecord && (
        <PayoutAccountPrompt
          bank={riderRecord.bank}
          onSaved={(bank) => setRiderRecord((prev) => (prev ? { ...prev, bank } : prev))}
        />
      )}
      <ErrorLine message={error} />
      <NoticeLine message={notice} />
      {children}
    </div>
  );

  if (view.kind === "bucket") {
    const bucket = buckets.find((b) => b.key === view.bucketKey);
    return shell(<BucketPage bucket={bucket} busy={busy} onAccept={acceptBucket} />);
  }

  if (view.kind === "delivery") {
    const pkg = packages.find((p) => p.orderId === view.orderId && p.sellerId === view.sellerId);
    return shell(
      <DeliveryPage
        pkg={pkg}
        busy={busy}
        onAction={act}
      />,
    );
  }

  if (view.kind === "section") {
    const title = RIDER_SECTION_TITLES[view.section];
    return shell(
      <div className="space-y-6">
        <BackLink />
        <Section title={`${title} (${sectionCounts[view.section]})`}>
          {view.section === "buckets-waiting" && (
            <>
              {availableBuckets.length === 0 && <EmptyState text="No buckets waiting to be accepted." />}
              {availableBuckets.map((bucket) => (
                <BucketOfferCard key={bucket.key} bucket={bucket} busy={busy === `bucket:${bucket.key}`} disabled={busy !== null} onAccept={() => acceptBucket(bucket)} />
              ))}
            </>
          )}
          {view.section === "singles-waiting" && (
            <>
              {availableShop.length === 0 && <EmptyState text="No single deliveries waiting." />}
              {availableShop.map((p) => (
                <SingleOfferCard
                  key={`${p.orderId}:${p.sellerId}`}
                  pkg={p}
                  busy={busy === `acc:${p.orderId}:${p.sellerId}`}
                  disabled={busy !== null}
                  onAccept={() =>
                    act(
                      `acc:${p.orderId}:${p.sellerId}`,
                      "/api/rider/accept",
                      { orderId: p.orderId, sellerId: p.sellerId, kind: "shop" },
                      `${p.orderCode} is yours. Collect it from ${p.shopName ?? "the shop"}.`,
                    )
                  }
                />
              ))}
            </>
          )}
          {view.section === "my-buckets" && (
            <>
              {myBuckets.length === 0 && <EmptyState text="You have not accepted any buckets." />}
              <div className="space-y-3">
                {myBuckets.map((bucket) => {
                  const open = bucket.packages.filter((p) => p.status !== "delivered");
                  const outCount = open.filter((p) => p.status === "out").length;
                  return (
                    <TrackingCard
                      key={bucket.key}
                      compact
                      code={`Bucket : ${bucket.bucketDate || "—"}`}
                      location={outCount > 0 ? `${outCount} out for delivery` : `${open.length} with you, on the way`}
                      status={`${open.length} ${open.length === 1 ? "delivery" : "deliveries"}`}
                      footer={`${bucket.company}${bucket.destState ? ` · ${bucket.destState}` : ""}`}
                      active={open.some(isActive)}
                      href={bucketHref(bucket.key)}
                    />
                  );
                })}
              </div>
            </>
          )}
          {view.section === "my-singles" && (
            <>
              {myShop.length === 0 && <EmptyState text="No single deliveries in progress." />}
              <div className="space-y-3">
                {myShop.map((p) => (
                  <TrackingCard
                    key={`${p.orderId}:${p.sellerId}`}
                    compact
                    code={p.orderCode}
                    location={currentPosition(p)}
                    status={statusLabel(p)}
                    footer={p.buyerName ? `For ${p.buyerName}` : undefined}
                    active={isActive(p)}
                    href={deliveryHref(p)}
                  />
                ))}
              </div>
            </>
          )}
          {view.section === "delivered" &&
            (delivered.length === 0 ? (
              <EmptyState text="No completed deliveries yet." />
            ) : (
              <PartnerCard className="divide-y divide-[#ECE8E1] p-0">
                {delivered.map((p) => (
                  <p key={`${p.orderId}:${p.sellerId}`} className="px-4 py-3 text-xs text-[#4D4942]">
                    {p.orderCode} · {p.buyerName || "Buyer"}
                  </p>
                ))}
              </PartnerCard>
            ))}
        </Section>
      </div>,
    );
  }

  // List view: each section is a button that opens its own page.
  const activePackage = (() => {
    const pkg = packages.find((p) => p.status === "out") ?? packages.find((p) => p.status === "transit" || p.status === "to_pickup");
    if (!pkg) return null;
    return {
      code: pkg.orderCode,
      location: currentPosition(pkg),
      status: statusLabel(pkg),
      footer: pkg.buyerName ? `For ${pkg.buyerName}` : undefined,
      href: deliveryHref(pkg),
    };
  })();
  const onTheWay = packages.filter((p) => p.status === "transit" || p.status === "out" || p.status === "to_pickup").length;
  const waiting = availableBuckets.reduce((n, b) => n + b.packages.filter((p) => p.status === "available").length, 0) + availableShop.length;

  const rows: Array<{ key: RiderSectionKey; hint: string }> = [
    { key: "buckets-waiting", hint: "Accept a whole bucket" },
    { key: "singles-waiting", hint: "Same-state deliveries to collect" },
    { key: "my-buckets", hint: "Buckets you have accepted" },
    { key: "my-singles", hint: "Single deliveries in progress" },
    { key: "delivered", hint: "Completed deliveries" },
  ];
  const row = (key: RiderSectionKey, hint: string) => (
    <Link
      key={key}
      href={riderSectionHref(key)}
      className="flex items-center justify-between gap-4 rounded-3xl bg-white p-5 ring-1 ring-[#ECE8E1] transition hover:bg-[#F7F5F2]"
    >
      <div className="min-w-0">
        <p className="font-sans text-sm font-bold text-[#111111]">{RIDER_SECTION_TITLES[key]}</p>
        <p className="mt-0.5 text-xs text-[#6E6A63]">{hint}</p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <span className="font-sans text-lg font-extrabold text-[#111111]">{sectionCounts[key]}</span>
        <ChevronRight className="h-4 w-4 text-[#6E6A63]" />
      </div>
    </Link>
  );

  // Each bar tab shows its own rows; the rows open the section pages.
  const tabRows: Record<Exclude<RiderTab, "home">, RiderSectionKey[]> = {
    offers: ["buckets-waiting", "singles-waiting"],
    deliveries: ["my-buckets", "my-singles"],
    delivered: ["delivered"],
  };
  const tabContent = tab === "home" ? null : <div className="space-y-3">{tabRows[tab].map((key) => row(key, rows.find((r) => r.key === key)?.hint ?? ""))}</div>;

  return shell(
    <RiderHome
      name={profileName}
      waiting={waiting}
      onTheWay={onTheWay}
      delivered={delivered.length}
      active={activePackage}
      tab={tab}
      onTab={setTab}
    >
      {tabContent}
    </RiderHome>,
  );
}

/** A bucket waiting for a rider: its details are visible before accepting. */
function BucketOfferCard({
  bucket,
  busy,
  disabled,
  onAccept,
}: {
  bucket: RiderBucket;
  busy: boolean;
  disabled: boolean;
  onAccept: () => void;
}) {
  const open = bucket.packages.filter((p) => p.status === "available").length;
  return (
    <PartnerCard>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold tracking-wider text-[#6E6A63] uppercase">Type: bucket · interstate</p>
          <p className="mt-1 text-sm font-bold text-[#111111]">{bucket.company}</p>
          <p className="text-xs text-[#4D4942]">
            Bus date {bucket.bucketDate || "—"} · To {bucket.destState || "—"}
          </p>
          <p className="mt-1 text-xs font-semibold text-[#111111]">
            {open} {open === 1 ? "delivery" : "deliveries"} in this bucket
          </p>
        </div>
        <div className="flex shrink-0 flex-col gap-2">
          <button
            type="button"
            onClick={onAccept}
            disabled={disabled}
            className="rounded-full bg-[#111111] px-4 py-2 text-[11px] font-semibold text-white disabled:opacity-40"
          >
            {busy ? "Accepting…" : "Accept bucket"}
          </button>
          <Link href={bucketHref(bucket.key)} className="rounded-full border border-[#DED9D0] px-4 py-2 text-center text-[11px] font-semibold text-[#111111]">
            See deliveries
          </Link>
        </div>
      </div>
    </PartnerCard>
  );
}

/** A single same-state delivery waiting for a rider: the type is shown before accepting. */
function SingleOfferCard({
  pkg,
  busy,
  disabled,
  onAccept,
}: {
  pkg: RiderPackage;
  busy: boolean;
  disabled: boolean;
  onAccept: () => void;
}) {
  return (
    <PartnerCard>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold tracking-wider text-[#6E6A63] uppercase">Type: single delivery · same state</p>
          <p className="mt-1 text-sm font-bold text-[#111111]">
            {pkg.orderCode} · {pkg.sellerName}
          </p>
          <p className="text-xs font-semibold text-[#111111]">
            Collect from {pkg.shopName}
            {pkg.shopAddress ? `, ${pkg.shopAddress}` : ""}
          </p>
          <p className="text-xs text-[#6E6A63]">Buyer details are shown after you accept.</p>
          <p className="mt-1 text-[11px] text-[#6E6A63]">{pkg.items.join(", ")}</p>
        </div>
        <button
          type="button"
          onClick={onAccept}
          disabled={disabled}
          className="shrink-0 rounded-full bg-[#111111] px-4 py-2 text-[11px] font-semibold text-white disabled:opacity-40"
        >
          {busy ? "Accepting…" : "Accept delivery"}
        </button>
      </div>
    </PartnerCard>
  );
}

/** The bucket page: every delivery inside, with the count. Accepted ones open their delivery page. */
function BucketPage({
  bucket,
  busy,
  onAccept,
}: {
  bucket: RiderBucket | undefined;
  busy: string | null;
  onAccept: (bucket: RiderBucket) => void;
}) {
  if (!bucket) {
    return (
      <div className="space-y-4">
        <BackLink />
        <EmptyState text="This bucket is not in your list any more." />
      </div>
    );
  }
  const open = bucket.packages.filter((p) => p.status === "available");
  const mine = bucket.packages.filter((p) => p.status !== "available");
  return (
    <div className="space-y-6">
      <BackLink />
      <PartnerHeader
        eyebrow="Bucket"
        title={bucket.company}
        subtitle={`Bus date ${bucket.bucketDate || "—"} · To ${bucket.destState || "—"}`}
      >
        <StatTile label="Deliveries" value={bucket.packages.length} />
        <StatTile label="Open" value={open.length} tone={open.length > 0 ? "alert" : "default"} />
      </PartnerHeader>

      {open.length > 0 && (
        <PartnerCard className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-[#4D4942]">Accepting takes all {open.length} open {open.length === 1 ? "delivery" : "deliveries"} in this bucket.</p>
          <button
            type="button"
            onClick={() => onAccept(bucket)}
            disabled={busy !== null}
            className="rounded-full bg-[#111111] px-4 py-2 text-[11px] font-semibold text-white disabled:opacity-40"
          >
            {busy === `bucket:${bucket.key}` ? "Accepting…" : "Accept bucket"}
          </button>
        </PartnerCard>
      )}

      <Section title={`Deliveries in this bucket (${bucket.packages.length})`}>
        <div className="space-y-3">
          {mine.map((p) => (
            <TrackingCard
              key={`${p.orderId}:${p.sellerId}`}
              compact
              code={p.orderCode}
              location={currentPosition(p)}
              status={statusLabel(p)}
              footer={p.buyerName ? `For ${p.buyerName}` : undefined}
              active={isActive(p)}
              href={deliveryHref(p)}
            />
          ))}
          {open.map((p) => (
            <PartnerCard key={`${p.orderId}:${p.sellerId}`}>
              <p className="text-sm font-semibold text-[#111111]">{p.orderCode}</p>
              <p className="text-xs text-[#111111]">Buyer: {p.buyerName}</p>
              <p className="text-xs text-[#6E6A63]">{p.address || "No address"}, {p.buyerState}</p>
              {p.note && <p className="mt-1 text-xs font-semibold text-[#111111]">Note: {p.note}</p>}
              <p className="mt-2 text-[11px] text-[#6E6A63]">{statusLabel(p)} · accept the bucket to take it</p>
            </PartnerCard>
          ))}
        </div>
      </Section>
    </div>
  );
}

/** The delivery page: the tracking card for one package, its details, and the next action. */
function DeliveryPage({
  pkg,
  busy,
  onAction,
}: {
  pkg: RiderPackage | undefined;
  busy: string | null;
  onAction: (key: string, path: string, body: unknown, done: string) => Promise<void>;
}) {
  if (!pkg) {
    return (
      <div className="space-y-4">
        <BackLink />
        <EmptyState text="This delivery is not in your list any more." />
      </div>
    );
  }
  const key = `${pkg.orderId}:${pkg.sellerId}`;
  const body = { orderId: pkg.orderId, sellerId: pkg.sellerId };
  const buyerWa = normalizeNigerianWhatsApp(pkg.buyerPhone);
  const waHref = buyerWa
    ? buildWhatsAppUrl(`Hello ${pkg.buyerName}, this is OgoBest Boutique delivering your order ${pkg.orderCode}.`, buyerWa)
    : null;

  // The next action depends on where the package is in its journey.
  let action: { label: string; path: string; done: string; key: string } | null = null;
  if (pkg.kind === "shop" && pkg.status === "to_pickup") {
    action = { label: "Picked up from shop", path: "/api/rider/shop-pickup", done: `${pkg.orderCode} is picked up. It is now on the way to the buyer.`, key: `pick:${key}` };
  } else if (pkg.status === "transit") {
    action = { label: "Out for delivery", path: "/api/rider/out-for-delivery", done: `${pkg.orderCode} is out for delivery.`, key: `out:${key}` };
  } else if (pkg.status === "out") {
    action = { label: "Delivered", path: "/api/rider/delivered", done: `${pkg.orderCode} is delivered.`, key: `done:${key}` };
  }

  return (
    <div className="space-y-6">
      <BackLink />
      <div className="mx-auto max-w-md">
        <TrackingCard
          code={`Order : ${pkg.orderCode}`}
          location={currentPosition(pkg)}
          status={statusLabel(pkg)}
          footer={pkg.kind === "shop" ? "Single delivery · from shop" : `Bucket delivery · ${pkg.company ?? "bus company"}`}
          active={isActive(pkg)}
        />
      </div>

      <PartnerCard className="mx-auto max-w-md space-y-3">
        <p className="text-[11px] font-semibold tracking-wider text-[#6E6A63] uppercase">Buyer</p>
        <p className="text-sm font-semibold text-[#111111]">{pkg.buyerName || "—"}</p>
        <p className="text-xs text-[#6E6A63]">
          {pkg.address || "No address"}, {pkg.buyerState}
        </p>
        {pkg.note && <p className="text-xs font-semibold text-[#111111]">Note: {pkg.note}</p>}
        <p className="text-[11px] text-[#6E6A63]">{pkg.items.join(", ")}</p>
        {pkg.kind === "shop" && (
          <p className="text-xs font-semibold text-[#111111]">
            Collect from {pkg.shopName}
            {pkg.shopAddress ? `, ${pkg.shopAddress}` : ""}
          </p>
        )}
        {pkg.kind === "handover" && pkg.company && (
          <p className="text-xs text-[#4D4942]">
            Bucket from {pkg.company}, bus date {pkg.bucketDate || "—"}
          </p>
        )}
        {pkg.buyerPhone && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <a href={`tel:${pkg.buyerPhone.replace(/\s/g, "")}`} className="rounded-full border border-[#DED9D0] px-3 py-1.5 text-xs font-semibold text-[#111111]">
              Call {pkg.buyerPhone}
            </a>
            <WhatsAppLink href={waHref} />
          </div>
        )}
      </PartnerCard>

      {action && (
        <div className="mx-auto max-w-md">
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => onAction(action.key, action.path, body, action.done)}
            className="h-11 w-full rounded-full bg-[#111111] text-xs font-semibold tracking-wide text-white disabled:opacity-40"
          >
            {busy === action.key ? "Saving…" : action.label}
          </button>
        </div>
      )}
    </div>
  );
}

function BackLink() {
  return (
    <Link href="/business/rider" className="text-xs font-semibold text-[#111111] hover:underline">
      ← Back to your deliveries
    </Link>
  );
}
