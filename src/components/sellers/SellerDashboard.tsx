"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AdminProductsPanel } from "@/components/admin/AdminProductsPanel";
import {
  createSellerProductRequest,
  fetchMySeller,
  fetchSellerOrders,
  fetchSellerProducts,
  postSellerDelivery,
  setSellerProductPublishedRequest,
  setSellerVariantStockRequest,
  updateSellerProductRequest,
} from "@/lib/sellers/client";
import { SELLER_DELIVERY_LABELS, SELLER_DELIVERY_STEPS } from "@/lib/sellers/delivery-steps";
import { formatNaira } from "@/lib/utils/currency";
import { useAccountStore } from "@/lib/store/account-store";
import type { Product, Seller, SellerDeliveryStatus } from "@/types/store";
import type { SellerOrderView } from "@/lib/sellers/seller-orders";

type Tab = "products" | "orders";

export function SellerDashboard() {
  const status = useAccountStore((s) => s.status);
  const openAuth = useAccountStore((s) => s.openAuth);
  const [seller, setSeller] = useState<Seller | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [tab, setTab] = useState<Tab>("products");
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
        <p className="text-sm text-[#4D4942]">Log in to open your seller dashboard.</p>
        <button
          type="button"
          onClick={() => openAuth("login")}
          className="mt-4 h-11 rounded-full bg-[#111111] px-6 text-xs font-semibold text-white hover:bg-[#2A2A2A]"
        >
          Log in
        </button>
      </Shell>
    );
  }

  if (!seller || seller.status !== "approved") {
    return (
      <Shell>
        <p className="text-sm text-[#4D4942]">
          {seller
            ? "Your seller account is not approved yet, so the dashboard is not open."
            : "You have not applied to sell yet."}
        </p>
        <Link
          href="/sell"
          className="mt-4 inline-flex h-11 items-center rounded-full bg-[#111111] px-6 text-xs font-semibold text-white hover:bg-[#2A2A2A]"
        >
          {seller ? "View your application" : "Apply to sell"}
        </Link>
      </Shell>
    );
  }

  return (
    <Shell>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold tracking-wider text-[#6E6A63] uppercase">Seller dashboard</p>
          <h1 className="font-sans text-2xl font-extrabold tracking-tight text-[#111111]">{seller.businessName}</h1>
        </div>
        <div className="flex gap-1.5">
          {(["products", "orders"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`rounded-full px-4 py-2 text-xs font-semibold capitalize transition ${
                tab === t ? "bg-[#111111] text-white" : "bg-[#F7F5F2] text-[#111111] hover:bg-[#ECE8E1]"
              }`}
            >
              {t}
              {t === "orders" && waitingCount > 0 && (
                <span
                  aria-label={`${waitingCount} orders waiting`}
                  className="ml-1.5 rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold text-white"
                >
                  {waitingCount}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {tab === "products" ? (
        <SellerProductsTab />
      ) : (
        <SellerOrdersTab
          orders={orders}
          loaded={ordersLoaded}
          error={ordersError}
          onError={setOrdersError}
          onOrderUpdated={(updated) => setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)))}
        />
      )}
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-10">
      <div className="rounded-3xl border border-[#ECE8E1] bg-surface p-6 sm:p-8">{children}</div>
    </main>
  );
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
  onError,
  onOrderUpdated,
}: {
  orders: SellerOrderView[];
  loaded: boolean;
  error: string | null;
  onError: (message: string | null) => void;
  onOrderUpdated: (order: SellerOrderView) => void;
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
    <div className="space-y-4">
      {error && (
        <p role="alert" className="text-xs text-red-700">
          {error}
        </p>
      )}
      {orders.map((order) => (
        <SellerOrderCard key={order.id} order={order} onUpdated={onOrderUpdated} onError={onError} />
      ))}
    </div>
  );
}

/** Orders the seller can act on now: payment confirmed and a next packing or handover step is open. */
function countWaitingForSeller(orders: SellerOrderView[]): number {
  return orders.filter((order) => {
    const index = SELLER_DELIVERY_STEPS.indexOf(order.delivery.status);
    return order.readyToPack && index !== -1 && index < SELLER_DELIVERY_STEPS.length - 1;
  }).length;
}

function SellerOrderCard({
  order,
  onUpdated,
  onError,
}: {
  order: SellerOrderView;
  onUpdated: (order: SellerOrderView) => void;
  onError: (message: string | null) => void;
}) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const current = order.delivery.status;
  const currentIndex = stepIndex(current);
  // Steps the seller controls. Past "at_collection_centre" (or on older statuses) there is no next step for them.
  const next: SellerDeliveryStatus | undefined = currentIndex === -1 ? undefined : SELLER_DELIVERY_STEPS[currentIndex + 1];
  const subtotal = order.items.reduce((sum, item) => sum + item.unitPriceKobo * item.quantity, 0);

  async function advance() {
    if (!next || busy) return;
    setBusy(true);
    onError(null);
    try {
      onUpdated(await postSellerDelivery(order.id, next, note));
      setNote("");
    } catch (err) {
      onError(err instanceof Error ? err.message : "Could not update this order.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl border border-[#ECE8E1] bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-xs font-bold text-[#111111]">{order.orderCode}</p>
          <p className="text-xs text-[#6E6A63]">{new Date(order.createdAt).toLocaleString("en-NG")}</p>
        </div>
        <span className="rounded-full border border-[#DED9D0] bg-[#F7F5F2] px-3 py-1 text-xs font-semibold text-[#111111]">
          {order.readyToPack ? SELLER_DELIVERY_LABELS[current] : "Awaiting payment confirmation"}
        </span>
      </div>

      {order.deliveryDeadline && next && (
        <p className="mt-3 text-xs font-semibold text-[#111111]">
          Take your items to a collection centre by {new Date(order.deliveryDeadline).toLocaleString("en-NG")}. Items not handed over in time are cancelled and refunded.
        </p>
      )}

      {/* Buyer details are never shown to sellers. OgoBest handles delivery from the collection centre. */}
      <div className="mt-4 grid gap-4 text-xs text-[#4D4942] sm:grid-cols-2">
        <div>
          <p className="font-semibold text-[#111111]">Your items</p>
          <ul className="mt-1 space-y-1">
            {order.items.map((item) => (
              <li key={`${item.sku}-${item.productId}`}>
                {item.quantity} × {item.name} ({item.size}, {item.color})
              </li>
            ))}
          </ul>
          <p className="mt-1 font-semibold text-[#111111]">Your share: {formatNaira(subtotal)}</p>
        </div>
      </div>

      {order.delivery.history.length > 0 && (
        <ol className="mt-4 space-y-1 border-l border-[#DED9D0] pl-3 text-xs text-[#6E6A63]">
          {order.delivery.history.map((event) => (
            <li key={event.timestamp}>
              <span className="font-semibold text-[#111111]">{SELLER_DELIVERY_LABELS[event.status]}</span> ·{" "}
              {new Date(event.timestamp).toLocaleString("en-NG")}
              {event.note && <span> — {event.note}</span>}
            </li>
          ))}
        </ol>
      )}

      {next && !order.readyToPack ? (
        <p className="mt-4 text-xs font-semibold text-[#6E6A63]">
          Packing starts once OgoBest confirms this customer&apos;s payment. You will see the packing button here then.
        </p>
      ) : next ? (
        <div className="mt-4 flex flex-wrap items-end gap-2">
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Optional note (e.g. rider name)"
            maxLength={300}
            className="h-10 min-w-[12rem] flex-1 rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-3 text-xs text-[#111111]"
          />
          <button
            type="button"
            onClick={advance}
            disabled={busy}
            className="h-10 rounded-full bg-[#111111] px-5 text-xs font-semibold text-white hover:bg-[#2A2A2A] disabled:opacity-60"
          >
            Mark as {SELLER_DELIVERY_LABELS[next]}
          </button>
        </div>
      ) : current === "cancelled" ? (
        <p className="mt-4 text-xs font-semibold text-red-700">
          Cancelled: the delivery deadline passed. The customer is being refunded.
        </p>
      ) : current === "at_collection_centre" ? (
        <p className="mt-4 text-xs font-semibold text-[#6E6A63]">Waiting for OgoBest to confirm collection.</p>
      ) : current === "collected" ? (
        <p className="mt-4 text-xs font-semibold text-emerald-700">Collected by OgoBest.</p>
      ) : (
        <p className="mt-4 text-xs font-semibold text-emerald-700">Delivered</p>
      )}
    </div>
  );
}

function stepIndex(status: SellerDeliveryStatus): number {
  return SELLER_DELIVERY_STEPS.indexOf(status);
}
