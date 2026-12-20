"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { signOut } from "firebase/auth";
import { countOutstandingOrders } from "@/lib/collection/awaiting";
import { getClientAuth, isFirebaseClientConfigured } from "@/lib/firebase/client";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { Truck,
  Bell,
  Calendar,
  ChevronLeft,
  CreditCard,
  ExternalLink,
  Image as ImageIcon,
  LayoutGrid,
  Menu,
  Package,
  Settings,
  ShoppingBag,
  ShoppingCart,
  MapPin,
  Store,
  Users,
  X,
Bike, ClipboardCheck, Wallet, Megaphone } from "lucide-react";
import { STORE_INFO } from "@/lib/constants/store";
import { useAdminStore } from "@/lib/store/admin-store";
import { formatNaira } from "@/lib/utils/currency";
import { AdminOverview } from "@/components/admin/AdminOverview";
import { AdminOrdersPanel } from "@/components/admin/AdminOrdersPanel";
import { AdminConfirmPaymentPanel, isAwaitingPayment } from "@/components/admin/AdminConfirmPaymentPanel";
import { AdminProductsPanel } from "@/components/admin/AdminProductsPanel";
import { saveProductReview } from "@/lib/data/admin-sync";
import { AdminSellersPanel } from "@/components/admin/AdminSellersPanel";
import { AdminCollectionCentresPanel } from "@/components/admin/AdminCollectionCentresPanel";
import { AdminReadyForDeliveryPanel } from "@/components/admin/AdminReadyForDeliveryPanel";
import { AdminRidersPanel } from "@/components/admin/AdminRidersPanel";
import { fetchAdminRiders } from "@/lib/riders/client";
import { fetchAdminOfficers } from "@/lib/officers/client";
import { AdminOfficersPanel } from "@/components/admin/AdminOfficersPanel";
import { countWaitingByState } from "@/lib/collection/waiting";
import { AdminRefundsPanel } from "@/components/admin/AdminRefundsPanel";
import { AdminSettingsPanel } from "@/components/admin/AdminSettingsPanel";
import { AdminPayoutsPanel } from "@/components/admin/AdminPayoutsPanel";
import { AdminPromotionsPanel } from "@/components/admin/AdminPromotionsPanel";

type AdminTab = "overview" | "orders" | "store_orders" | "riders" | "officers" | "confirm_payment" | "products" | "sellers" | "collection" | "ready_delivery" | "payouts" | "promotions" | "customers" | "settings";

const emptySubscribe = () => () => {};
function useIsClient(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
}

export function AdminDashboardClient() {
  const isClient = useIsClient();
  const searchParams = useSearchParams();
  const requestedTab = searchParams.get("tab");
  const [activeTab, setActiveTab] = useState<AdminTab>(
    requestedTab === "collection" || requestedTab === "store_orders" || requestedTab === "riders" || requestedTab === "officers" ||requestedTab === "ready_delivery" || requestedTab === "sellers" || requestedTab === "orders" ? requestedTab : "overview",
  );
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const router = useRouter();

  const products = useAdminStore((state) => state.products);
  const settings = useAdminStore((state) => state.settings);
  const syncError = useAdminStore((state) => state.syncError);

  useEffect(() => {
    if (!isFirebaseClientConfigured()) return;
    return useAdminStore.getState().startSync();
  }, []);
  const updateVariantStock = useAdminStore((state) => state.updateVariantStock);
  const toggleProductPublished = useAdminStore(
    (state) => state.toggleProductPublished,
  );
  const addProduct = useAdminStore((state) => state.addProduct);
  const updateProduct = useAdminStore((state) => state.updateProduct);
  const updateSettings = useAdminStore((state) => state.updateSettings);

  const orders = useAdminStore((state) => state.orders);
  const deleteOrder = useAdminStore((state) => state.deleteOrder);
  const clearAllOrders = useAdminStore((state) => state.clearAllOrders);

  // Collection officer applications waiting for approval.
  const [pendingOfficers, setPendingOfficers] = useState(0);
  useEffect(() => {
    let active = true;
    fetchAdminOfficers()
      .then((list) => {
        if (active) setPendingOfficers(list.filter((o) => o.status === "pending").length);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Rider applications waiting for approval.
  const [pendingRiders, setPendingRiders] = useState(0);
  useEffect(() => {
    let active = true;
    fetchAdminRiders()
      .then((list) => {
        if (active) setPendingRiders(list.filter((r) => r.status === "pending").length);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Orders that contain at least one item the admin posted (no seller). Delivery progress is set by hand.
  const storeOrders = useMemo(() => orders.filter((o) => o.items.some((item) => !item.sellerId)), [orders]);
  const storeOrdersNeedingAction = useMemo(
    () => storeOrders.filter((o) => o.paymentStatus === "awaiting_transfer" || o.paymentStatus === "pending").length,
    [storeOrders],
  );

  const pendingOrdersCount = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.paymentStatus === "awaiting_transfer" ||
          o.paymentStatus === "pending" ||
          o.trackingStatus === "order_placed",
      ).length,
    [orders],
  );

  // Orders waiting for payment to be confirmed by the admin.
  const awaitingPaymentCount = useMemo(() => orders.filter(isAwaitingPayment).length, [orders]);

  // Packages collected from centres, waiting for their state’s delivery day.
  const readyForDeliveryCount = useMemo(
    () => [...countWaitingByState(orders).values()].reduce((sum, n) => sum + n, 0),
    [orders],
  );

  // Seller goods brought to a collection centre and waiting for OgoBest to confirm collection.
  const collectionWaitingCount = useMemo(
    () =>
      orders.reduce(
        (sum, o) =>
          sum + Object.values(o.sellerDeliveries ?? {}).filter((d) => d.status === "at_collection_centre").length,
        0,
      ),
    [orders],
  );

  // Seller orders still to be brought to a centre or paid for: shown yellow beside the red awaiting count.
  const yetToSubmitCount = useMemo(() => countOutstandingOrders(orders), [orders]);

  // Aggregate unique customers from orders
  const customers = useMemo(() => {
    const map = new Map<
      string,
      {
        name: string;
        phone: string;
        email?: string;
        ordersCount: number;
        totalSpentKobo: number;
      }
    >();

    for (const order of orders) {
      const key = order.customer.phone;
      const existing = map.get(key);
      if (existing) {
        existing.ordersCount += 1;
        existing.totalSpentKobo += order.totalKobo;
      } else {
        map.set(key, {
          name: order.customer.fullName,
          phone: order.customer.phone,
          email: order.customer.email,
          ordersCount: 1,
          totalSpentKobo: order.totalKobo,
        });
      }
    }
    return Array.from(map.values());
  }, [orders]);

  const todayFormatted = isClient
    ? new Intl.DateTimeFormat("en-NG", {
        day: "numeric",
        month: "short",
        year: "numeric",
      }).format(new Date())
    : "Today";

  function handleManageOrder(orderId: string) {
    setMobileNavOpen(false);
    router.push(`/admin/orders/${orderId}`);
  }

  function handleSelectTab(tab: AdminTab) {
    setActiveTab(tab);
    setMobileNavOpen(false);
  }

  const navItems: Array<{
    id: AdminTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
    secondaryBadge?: number;
  }> = [
    { id: "overview", label: "Overview", icon: LayoutGrid },
    {
      id: "orders",
      label: "Orders & Tracking",
      icon: ShoppingCart,
      badge: pendingOrdersCount,
    },
    {
      id: "riders",
      label: "Riders",
      icon: Bike,
      badge: pendingRiders,
    },
    {
      id: "officers",
      label: "Collection officers",
      icon: ClipboardCheck,
      badge: pendingOfficers,
    },
    {
      id: "store_orders",
      label: "Our Store Orders",
      icon: Store,
      badge: storeOrdersNeedingAction,
    },
    {
      id: "confirm_payment",
      label: "Confirm Payment",
      icon: CreditCard,
      badge: awaitingPaymentCount,
    },
    {
      id: "products",
      label: "Products & Stock",
      icon: Package,
      badge: products.filter((p) => p.reviewStatus === "pending").length,
    },
    { id: "sellers", label: "Sellers", icon: Store },
    {
      id: "collection",
      label: "Collection Centres",
      icon: MapPin,
      badge: collectionWaitingCount,
      secondaryBadge: yetToSubmitCount,
    },
    {
      id: "ready_delivery",
      label: "Ready for Delivery",
      icon: Truck,
      badge: readyForDeliveryCount,
    },
    { id: "payouts", label: "Payouts", icon: Wallet },
    { id: "promotions", label: "Promotions", icon: Megaphone },
    { id: "customers", label: "Customers", icon: Users },
    { id: "settings", label: "Settings", icon: Settings },
  ];

  const sidebarContent = (
    <div className="flex min-h-full flex-col justify-between p-5">
      <div>
        {/* Brand Header */}
        <div className="flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <Image
              src="/images/logo.webp"
              alt="OgoBest Boutique"
              width={1024}
              height={1024}
              className="h-12 w-auto"
            />
            <p className="text-[10px] font-medium text-[#6E6A63]">
              Store Admin
            </p>
          </Link>

          <Link
            href="/"
            title="Back to Storefront"
            className="hidden h-7 w-7 items-center justify-center rounded-full border border-[#DED9D0] bg-white text-[#111111] hover:border-[#111111] lg:flex"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* Main Menu */}
        <div className="mt-8">
          <p className="px-3 text-[11px] font-semibold text-[#6E6A63]">
            Main Menu
          </p>
          <ul className="mt-2 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => handleSelectTab(item.id)}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-xs font-semibold transition ${
                      isActive
                        ? "bg-white text-[#111111] shadow-2xs"
                        : "text-[#5D5952] hover:bg-white/60 hover:text-[#111111]"
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </span>
                    <span className="flex items-center gap-1">
                      {typeof item.badge === "number" && item.badge > 0 && (
                        <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1.5 text-[10px] font-bold text-white">
                          {item.badge}
                        </span>
                      )}
                      {typeof item.secondaryBadge === "number" && item.secondaryBadge > 0 && (
                        <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-400 px-1.5 text-[10px] font-bold text-amber-950">
                          {item.secondaryBadge}
                        </span>
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Sales Channels */}
        <div className="mt-8">
          <p className="px-3 text-[11px] font-semibold text-[#6E6A63]">
            Sales Channels
          </p>
          <ul className="mt-2 space-y-1 text-xs font-medium text-[#5D5952]">
            <li>
              <Link
                href="/"
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 hover:bg-white/60 hover:text-[#111111]"
              >
                <ShoppingBag className="h-4 w-4" />
                Online Store
              </Link>
            </li>
            <li>
              <Link
                href="/visit-us"
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 hover:bg-white/60 hover:text-[#111111]"
              >
                <Store className="h-4 w-4" />
                Boutique
              </Link>
            </li>
          </ul>
        </div>

        {/* Connected Apps */}
        <div className="mt-8">
          <p className="px-3 text-[11px] font-semibold text-[#6E6A63]">
            Integrations
          </p>
          <ul className="mt-2 space-y-1.5 px-3 text-xs font-medium text-[#5D5952]">
            <li className="flex items-center justify-between py-1">
              <span className="flex items-center gap-2">
                <CreditCard className="h-3.5 w-3.5 text-[#111111]" />
                Paystack
              </span>
              <span className="h-2 w-2 rounded-full bg-amber-500" />
            </li>
            <li className="flex items-center justify-between py-1">
              <span className="flex items-center gap-2">
                <ImageIcon className="h-3.5 w-3.5 text-[#111111]" />
                Cloudinary
              </span>
              <span className="h-2 w-2 rounded-full bg-amber-500" />
            </li>
          </ul>
        </div>
      </div>

      {/* Bottom Login Preview Link */}
      <div className="mt-8 border-t border-[#E6E1D8] pt-4">
        <Link
          href="/admin/login"
          className="block rounded-xl bg-white/80 px-3 py-2.5 text-center text-xs font-semibold text-[#111111] transition hover:bg-white"
        >
          Admin Auth Screen →
        </Link>
        <button
          type="button"
          onClick={() => {
            if (isFirebaseClientConfigured()) void signOut(getClientAuth());
          }}
          className="mt-2 block w-full rounded-xl px-3 py-2.5 text-center text-xs font-semibold text-[#111111] transition hover:bg-white/80"
        >
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex h-dvh flex-col bg-[#F7F5F2] p-0 sm:p-4 lg:p-6">
      {syncError && (
        <div role="alert" className="mx-auto mb-3 w-full max-w-[1440px] shrink-0 rounded-xl bg-red-50 px-4 py-2.5 text-xs text-red-700">
          {syncError}
        </div>
      )}
      {/* One screen: the sidebar and the page content each scroll on their own. */}
      <div className="mx-auto flex min-h-0 w-full max-w-[1440px] flex-1 overflow-hidden bg-surface shadow-xs sm:rounded-3xl sm:border sm:border-[#ECE8E1]">
        {/* Desktop Sidebar */}
        <aside className="hidden w-64 shrink-0 overflow-y-auto overscroll-contain border-r border-[#ECE8E1] bg-[#F7F5F2]/65 [scrollbar-width:thin] lg:block">
          {sidebarContent}
        </aside>

        {/* Mobile Sidebar Drawer */}
        {mobileNavOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div
              className="fixed inset-0 bg-black/40"
              onClick={() => setMobileNavOpen(false)}
            />
            <aside className="relative z-10 h-full w-64 overflow-y-auto overscroll-contain bg-[#F7F5F2] [scrollbar-width:thin] shadow-xl">
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="absolute top-4 right-4 rounded-full p-1 text-[#111111]"
                aria-label="Close sidebar"
              >
                <X className="h-4 w-4" />
              </button>
              {sidebarContent}
            </aside>
          </div>
        )}

        {/* Main Panel */}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-surface">
          {/* Top Greeting Bar */}
          <header className="flex shrink-0 flex-wrap items-center justify-between gap-4 border-b border-[#ECE8E1] px-5 py-5 sm:px-8">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#DED9D0] text-[#111111] lg:hidden"
                aria-label="Open admin menu"
              >
                <Menu className="h-4 w-4" />
              </button>

              <div>
                <h1 className="font-sans text-lg font-extrabold text-[#111111] sm:text-xl">
                  Welcome, {STORE_INFO.name}
                </h1>
                <p className="text-xs text-[#6E6A63]">
                  Here&apos;s what&apos;s happening with your boutique today
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <div className="hidden items-center gap-2 rounded-full border border-[#ECE8E1] bg-[#F7F5F2] px-3.5 py-1.5 text-xs font-medium text-[#111111] sm:inline-flex">
                <Calendar className="h-3.5 w-3.5 text-[#6E6A63]" />
                {todayFormatted}
              </div>

              <button
                type="button"
                onClick={() => setActiveTab("orders")}
                className="relative flex h-9 w-9 items-center justify-center rounded-full border border-[#ECE8E1] bg-white text-[#111111] hover:bg-[#F7F5F2]"
                aria-label="Pending orders notification"
              >
                <Bell className="h-4 w-4" />
                {pendingOrdersCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white">
                    {pendingOrdersCount}
                  </span>
                )}
              </button>

              <Link
                href="/"
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#111111] px-4 text-xs font-semibold text-white transition hover:bg-[#2A2A2A]"
              >
                Storefront
                <ExternalLink className="h-3 w-3" />
              </Link>
            </div>
          </header>

          {/* Active Tab Content */}
          <div className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain p-4 [scrollbar-width:thin] sm:p-8">
            {activeTab === "overview" && (
              <AdminOverview
                products={products}
                orders={orders}
                onManageOrder={handleManageOrder}
                onGoToOrders={() => setActiveTab("orders")}
              />
            )}

            {activeTab === "orders" && (
              <AdminOrdersPanel
                orders={orders}
                onOpenOrder={handleManageOrder}
                onDeleteOrder={deleteOrder}
                onClearAllOrders={clearAllOrders}
              />
            )}

            {activeTab === "riders" && <AdminRidersPanel />}
            {activeTab === "payouts" && <AdminPayoutsPanel />}
            {activeTab === "promotions" && <AdminPromotionsPanel />}
            {activeTab === "officers" && <AdminOfficersPanel />}

            {activeTab === "store_orders" && (
              <AdminOrdersPanel
                orders={storeOrders}
                onOpenOrder={handleManageOrder}
                onDeleteOrder={deleteOrder}
              />
            )}

            {activeTab === "confirm_payment" && <AdminConfirmPaymentPanel orders={orders} />}

            {activeTab === "products" && (
              <AdminProductsPanel
                products={products}
                onReviewProduct={saveProductReview}
                onUpdateVariantStock={updateVariantStock}
                onTogglePublished={toggleProductPublished}
                onAddProduct={addProduct}
                onUpdateProduct={updateProduct}
              />
            )}

            {activeTab === "sellers" && (
              <div className="space-y-6">
                <AdminRefundsPanel orders={orders} />
                <AdminSellersPanel products={products} />
              </div>
            )}

            {activeTab === "collection" && <AdminCollectionCentresPanel orders={orders} />}

            {activeTab === "ready_delivery" && <AdminReadyForDeliveryPanel orders={orders} />}

            {activeTab === "customers" && (
              <div className="rounded-2xl border border-[#ECE8E1] bg-surface p-6">
                <h2 className="font-sans text-base font-bold text-[#111111]">
                  Customers ({customers.length})
                </h2>
                <p className="mt-1 text-xs text-[#6E6A63]">
                  Shoppers aggregated from online &amp; pickup orders.
                </p>

                <div className="mt-5 overflow-x-auto">
                  <table className="w-full min-w-[480px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#ECE8E1] text-[#6E6A63]">
                        <th className="py-2.5 font-medium">Name</th>
                        <th className="py-2.5 font-medium">Phone / WhatsApp</th>
                        <th className="py-2.5 font-medium">Orders</th>
                        <th className="py-2.5 text-right font-medium">
                          Total Spent
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#ECE8E1]">
                      {customers.map((customer) => (
                        <tr key={customer.phone}>
                          <td className="py-3 font-semibold text-[#111111]">
                            {customer.name}
                          </td>
                          <td className="py-3 text-[#5D5952]">
                            {customer.phone}
                          </td>
                          <td className="py-3 text-[#111111]">
                            {customer.ordersCount}
                          </td>
                          <td className="py-3 text-right font-bold text-[#111111]">
                            {formatNaira(customer.totalSpentKobo)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {activeTab === "settings" && (
              <AdminSettingsPanel
                settings={settings}
                onSaveSettings={updateSettings}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
