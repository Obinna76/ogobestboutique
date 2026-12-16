"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AdminProductsPanel } from "@/components/admin/AdminProductsPanel";
import {
  createSellerProductRequest,
  fetchMySeller,
  fetchSellerOrders,
  fetchSellerProducts,
  setSellerProductPublishedRequest,
  setSellerVariantStockRequest,
  updateSellerProductRequest,
} from "@/lib/sellers/client";
import { SELLER_DELIVERY_LABELS, SELLER_DELIVERY_STEPS, sellerOrderStatusLabel } from "@/lib/sellers/delivery-steps";
import { TrackingCard } from "@/components/ui/TrackingCard";
import { useAccountStore } from "@/lib/store/account-store";
import { logOut } from "@/lib/firebase/account";
import { SellerApplyForm } from "@/components/sellers/SellerApplyForm";
import { SellerOverview } from "@/components/sellers/SellerOverview";
import { PartnerSignUpCard } from "@/components/partner/PartnerSignUpCard";
import type { Product, Seller } from "@/types/store";
import type { SellerOrderView } from "@/lib/sellers/seller-orders";

type Tab = "overview" | "products" | "orders";

export function SellerDashboard() {
  const status = useAccountStore((s) => s.status);
  const openAuth = useAccountStore((s) => s.openAuth);
  const isPartner = useAccountStore((s) => s.isPartner);
  const [seller, setSeller] = useState<Seller | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [tab, setTab] = useState<Tab>("overview");
  const [orders, setOrders] = useState<SellerOrderView[]>([]);
  const [ordersLoaded, setOrdersLoaded] = useState(false);
  const [ordersError, setOrdersError] = useState<string | null>(null);

  useEffect(() => {
    if (!seller || seller.status !== "approved") return;
    let active = true;
    fetchSellerOrders()
      .then((list) => active && setOrders(list))
      .catch((err: unknown) => active && setOrdersError(err instanceof Error ? err.message : "Could not load orders."))
      .finally(() => active && setOrdersLoaded(true));
    return () => {
      active = false;
    };
  }, [seller]);

  const waitingCount = countWaitingForSeller(orders);

  useEffect(() => {
    if (status !== "signed_in") return;
    let active = true;
    fetchMySeller()
      .then((s) => active && setSeller(s))
      .catch(() => active && setSeller(null))
      .finally(() => active && setLoaded(true));
    return () => {
      active = false;
    };
  }, [status]);

  if (status === "loading" || (status === "signed_in" && !loaded)) {
    return <Shell><p className="text-sm text-[#6E6A63]">Loading…</p></Shell>;
  }

  if (status === "signed_out") {
    return (
      <Shell>
        <p className="text-sm text-[#4D4942]">Log in to open your seller dashboard, or register a business below.</p>
        <button
          type="button"
          onClick={() => openAuth("login")}
          className="mt-4 h-11 rounded-full bg-[#111111] px-6 text-xs font-semibold text-white hover:bg-[#2A2A2A]"
        >
          Log in
        </button>
        <div className="mt-8">
          <PartnerSignUpCard />
        </div>
      </Shell>
    );
  }

  if (seller && seller.status !== "approved") {
    return (
      <Shell>
        <p className="text-sm text-[#4D4942]">Your seller account is not approved yet, so the dashboard is not open.</p>
        <Link
          href="/sell"
          className="mt-4 inline-flex h-11 items-center rounded-full bg-[#111111] px-6 text-xs font-semibold text-white hover:bg-[#2A2A2A]"
        >
          View your application
        </Link>
      </Shell>
    );
  }

  if (!seller) {
    if (!isPartner) {
      return (
        <Shell>
          <p className="text-sm text-[#4D4942]">
            You are signed in with a customer account. Selling needs a registered business with a different email.
          </p>
          <button
            type="button"
            onClick={() => void logOut()}
            className="mt-4 h-11 rounded-full bg-[#111111] px-6 text-xs font-semibold text-white hover:bg-[#2A2A2A]"
          >
            Sign out to register a business
          </button>
        </Shell>
      );
    }
    return (
      <Shell>
        <div className="space-y-5">
          <p className="text-sm text-[#4D4942]">
            Fill in your business details and bank account. Admin approves each seller before you can post products.
          </p>
          <SellerApplyForm onSubmitted={setSeller} />
        </div>
      </Shell>
    );
  }

  const navItems: { key: Tab; label: string; badge?: number }[] = [
    { key: "overview", label: "Dashboard" },
    { key: "products", label: "Products" },
    { key: "orders", label: "Orders", badge: waitingCount },
  ];

  return (
    <Shell>
      <div className="grid gap-8 lg:grid-cols-[200px_minmax(0,1fr)]">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <nav aria-label="Seller sections" className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
            {navItems.map((item) => {
              const active = tab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setTab(item.key)}
                  aria-current={active ? "page" : undefined}
                  className={`flex shrink-0 items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left text-sm font-semibold transition ${
                    active ? "bg-[#111111] text-white" : "text-[#111111] hover:bg-[#F7F5F2]"
                  }`}
                >
                  {item.label}
                  {item.badge !== undefined && item.badge > 0 && (
                    <span aria-label={`${item.badge} orders waiting`} className="rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </aside>

        <div className="min-w-0">
          {tab === "overview" && (
            <SellerOverview
              seller={seller}
              orders={orders}
              ordersLoaded={ordersLoaded}
              waitingCount={waitingCount}
              onOpenOrders={() => setTab("orders")}
              onOpenProducts={() => setTab("products")}
            />
          )}
          {tab === "products" && (
            <div className="space-y-4">
              <h2 className="font-sans text-2xl font-extrabold tracking-tight text-[#111111]">Products</h2>
              <SellerProductsTab />
            </div>
          )}
          {tab === "orders" && (
            <div className="space-y-4">
              <h2 className="font-sans text-2xl font-extrabold tracking-tight text-[#111111]">Orders</h2>
              <SellerOrdersTab orders={orders} loaded={ordersLoaded} error={ordersError} />
            </div>
          )}
        </div>
      </div>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return <div className="space-y-6">{children}</div>;
}

function SellerProductsTab() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchSellerProducts()
      .then(setProducts)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load products."))
      .finally(() => setLoading(false));
  }, []);

  function replaceProduct(saved: Product) {
    setProducts((prev) => {
      const exists = prev.some((p) => p.id === saved.id);
      return exists ? prev.map((p) => (p.id === saved.id ? saved : p)) : [saved, ...prev];
    });
  }

  return (
    <div className="space-y-4">
      <p className="rounded-xl bg-[#F7F5F2] px-4 py-3 text-xs text-[#4D4942]">
        New and edited products are sent to the store for review. They appear in the shop once approved.
      </p>
      {error && (
        <p role="alert" className="text-xs text-red-700">
          {error}
        </p>
      )}
      {loading ? (
        <p className="text-sm text-[#6E6A63]">Loading products…</p>
      ) : (
        <AdminProductsPanel
          products={products}
          sellerMode
          imagePurpose="seller-product"
          onAddProduct={async (product) => replaceProduct(await createSellerProductRequest(product))}
          onUpdateProduct={async (product) => replaceProduct(await updateSellerProductRequest(product))}
          onTogglePublished={async (productId) => {
            const current = products.find((p) => p.id === productId);
            if (!current) return;
            try {
              replaceProduct(await setSellerProductPublishedRequest(productId, !current.isPublished));
            } catch (err) {
              setError(err instanceof Error ? err.message : "Could not change this product.");
            }
          }}
          onUpdateVariantStock={async (productId, sku, stock) => {
            try {
              replaceProduct(await setSellerVariantStockRequest(productId, sku, stock));
            } catch (err) {
              setError(err instanceof Error ? err.message : "Could not update stock.");
            }
          }}
        />
      )}
    </div>
  );
}

function SellerOrdersTab({
  orders,
  loaded,
  error,
}: {
  orders: SellerOrderView[];
  loaded: boolean;
  error: string | null;
}) {
  if (!loaded) return <p className="text-sm text-[#6E6A63]">Loading orders…</p>;
  if (orders.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-[#DED9D0] p-6 text-center text-sm text-[#6E6A63]">
        No orders with your products yet.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {error && (
        <p role="alert" className="text-xs text-red-700">
          {error}
        </p>
      )}
      <div className="space-y-3">
        {orders.map((order) => {
          const stage = order.readyToPack ? order.delivery.status : null;
          return (
            <TrackingCard
              key={order.id}
              compact
              code={order.orderCode}
              location={sellerOrderStatusLabel(order)}
              status={stage ? SELLER_DELIVERY_LABELS[stage] : "awaiting payment"}
              footer={new Date(order.createdAt).toLocaleDateString("en-NG")}
              active={order.readyToPack && stage !== "delivered" && stage !== "cancelled"}
              href={`/seller/orders/${order.id}`}
            />
          );
        })}
      </div>
    </div>
  );
}

/** Orders the seller can act on now: payment confirmed and a next packing or handover step is open. */
function countWaitingForSeller(orders: SellerOrderView[]): number {
  return orders.filter((order) => {
    const index = SELLER_DELIVERY_STEPS.indexOf(order.delivery.status);
    const lastIndex = order.sameState ? SELLER_DELIVERY_STEPS.indexOf("packed") : SELLER_DELIVERY_STEPS.length - 1;
    return order.readyToPack && index !== -1 && index < lastIndex;
  }).length;
}

