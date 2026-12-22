"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ArrowLeft, Briefcase, Heart, Menu, Search, ShoppingBag, ShieldCheck, Store, Truck, User, Warehouse, X, type LucideIcon } from "lucide-react";
import { selectCartCount, useCartStore } from "@/lib/store/cart-store";
import { useAccountStore } from "@/lib/store/account-store";
import { fetchMySeller } from "@/lib/sellers/client";
import { fetchMyRider } from "@/lib/riders/client";
import { fetchMyOfficer } from "@/lib/officers/client";
import { canGoBackInStore, recordPageView } from "@/lib/navigation/visit-trail";

/** The work icon a signed-in worker sees in place of the profile icon. */
interface WorkLink {
  href: string;
  label: string;
  icon: LucideIcon;
}

const NAV_LINKS = [
  { label: "Home", href: "/" },
  { label: "Shop", href: "/shop" },
  { label: "Offers", href: "/offers" },
  { label: "Collections", href: "/#categories" },
  { label: "Track Order", href: "/track" },
  { label: "Visit Us", href: "/visit-us" },
];

/** Page names shown in place of the wordmark. Longer prefixes come first so they win. */
const PAGE_TITLES: [prefix: string, title: string][] = [
  ["/orders/", "Order"],
  ["/seller/orders/", "Seller Order"],
  ["/business/rider/bucket/", "Rider Bucket"],
  ["/business/rider/delivery/", "Delivery"],
  ["/business/rider", "Rider Dashboard"],
  ["/business/seller", "Seller Dashboard"],
  ["/business/collection", "Collection Officer"],
  ["/business", "Business"],
  ["/shop", "Shop"],
  ["/track", "Track Order"],
  ["/visit-us", "Visit Us"],
  ["/account", "My Account"],
  ["/likes", "Liked Products"],
  ["/checkout", "Checkout"],
  ["/admin", "Admin"],
];

function pageTitleFor(pathname: string): string {
  const match = PAGE_TITLES.find(([prefix]) => pathname.startsWith(prefix));
  if (match) return match[1];
  const first = pathname.split("/").filter(Boolean)[0] ?? "";
  return first ? first.replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()) : "";
}

/** How long a single click waits before going back, so a double click can cancel it. */
const BACK_CLICK_DELAY_MS = 250;

const emptySubscribe = () => () => {};

function useIsClient(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
}

export function Navbar() {
  const router = useRouter();
  const pathname = usePathname();
  const isLanding = pathname === "/";
  useEffect(() => recordPageView(pathname), [pathname]);
  const cartCount = useCartStore(selectCartCount);
  const openDrawer = useCartStore((state) => state.openDrawer);
  const accountStatus = useAccountStore((state) => state.status);
  const isAdmin = useAccountStore((state) => state.isAdmin);
  const isPartner = useAccountStore((state) => state.isPartner);
  const likeCount = useAccountStore((state) => state.likedIds.length);
  const openAuth = useAccountStore((state) => state.openAuth);
  const isSignedIn = accountStatus === "signed_in";
  const backTimer = useRef<number | null>(null);

  // Clear a pending back navigation if the navbar goes away or the page changes.
  useEffect(() => {
    return () => {
      if (backTimer.current) window.clearTimeout(backTimer.current);
    };
  }, []);

  // Where a double click on the back button goes: the dashboard for the kind of account signed in.
  const dashboardHref = isAdmin ? "/admin" : isPartner ? "/business" : isSignedIn ? "/account" : "/";

  // Workers (partner accounts) see their work icon instead of the profile icon.
  const [approvedWork, setApprovedWork] = useState<WorkLink[]>([]);
  useEffect(() => {
    if (!isSignedIn || isAdmin || !isPartner) return;
    let active = true;
    Promise.all([fetchMyRider().catch(() => null), fetchMySeller().catch(() => null), fetchMyOfficer().catch(() => null)]).then(
      ([rider, seller, officer]) => {
        if (!active) return;
        const found: WorkLink[] = [];
        if (rider?.status === "approved") found.push({ href: "/business/rider", label: "Rider workspace", icon: Truck });
        if (seller?.status === "approved") found.push({ href: "/business/seller", label: "Seller dashboard", icon: Store });
        if (officer?.status === "approved") found.push({ href: "/business/collection", label: "Collection centre", icon: Warehouse });
        setApprovedWork(found);
      },
    );
    return () => {
      active = false;
    };
  }, [isSignedIn, isAdmin, isPartner]);

  // One approved role links straight to its workspace. Several, or none yet, link to the business page.
  const workLink: WorkLink | null =
    isSignedIn && isPartner && !isAdmin
      ? approvedWork.length === 1
        ? approvedWork[0]
        : { href: "/business", label: "Business workspace", icon: Briefcase }
      : null;
  // Customers, and visitors who are signed out (the icon opens log in), see the profile icon.
  const showProfile = !isAdmin && !isPartner;

  const mounted = useIsClient();
  // Workers (sellers, riders, officers) open their own partner pages by URL, so no worker links here.
  // Admins get a shortcut to their own store orders.
  const links = isAdmin ? [...NAV_LINKS, { label: "Our Store Orders", href: "/admin?tab=store_orders" }] : NAV_LINKS;
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [query, setQuery] = useState("");

  function handleSearchSubmit(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = query.trim();
    setSearchOpen(false);
    setMobileMenuOpen(false);
    if (trimmed) {
      router.push(`/shop?q=${encodeURIComponent(trimmed)}`);
    } else {
      router.push("/shop");
    }
  }

  return (
    <header className="sticky top-0 z-40 border-b border-[#ECE8E1] bg-surface/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-10">
        {/* Left: Mobile Menu (or Back outside the landing page) + Brand Wordmark */}
        <div className="flex items-center gap-3">
          {isLanding ? (
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-md text-ink hover:bg-surface-muted md:hidden"
              aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" />
              ) : (
                <Menu className="h-5 w-5" />
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={(event) => {
                // Browsers report the click count: 1 for a single click, 2 for the second click of a double click.
                if (event.detail >= 2) {
                  if (backTimer.current) window.clearTimeout(backTimer.current);
                  backTimer.current = null;
                  router.push(dashboardHref);
                  return;
                }
                // Wait briefly so a double click can cancel the single-click back navigation.
                if (backTimer.current) window.clearTimeout(backTimer.current);
                backTimer.current = window.setTimeout(() => {
                  backTimer.current = null;
                  if (canGoBackInStore()) router.back();
                  else router.push("/");
                }, BACK_CLICK_DELAY_MS);
              }}
              title="Back (double-click for dashboard)"
              className="inline-flex h-9 w-9 items-center justify-center rounded-md text-ink hover:bg-surface-muted"
              aria-label="Go back"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
          )}

          {isLanding ? (
            <Link
              href="/"
              className="flex items-baseline gap-1.5 text-ink"
              aria-label="OgoBest Boutique Home"
            >
              <span className="font-sans text-lg font-extrabold tracking-[0.16em] uppercase">
                OGOBEST
              </span>
              <span className="hidden text-[10px] font-semibold tracking-[0.2em] text-ink-muted uppercase sm:inline">
                Boutique
              </span>
            </Link>
          ) : (
            <h1 className="truncate font-sans text-base font-bold tracking-[0.02em] text-ink sm:text-lg">
              {pageTitleFor(pathname)}
            </h1>
          )}
        </div>

        {/* Center: Primary Navigation */}
        <nav
          aria-label="Main navigation"
          className="hidden items-center gap-8 md:flex"
        >
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-[13px] font-medium text-ink transition-colors hover:text-ink-muted"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        {/* Right: Utility Icons */}
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => setSearchOpen((prev) => !prev)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-ink transition hover:bg-surface-muted"
            aria-label="Search products"
          >
            <Search className="h-[18px] w-[18px] stroke-[1.75]" />
          </button>

          {isAdmin && (
            <Link
              href="/admin"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-ink transition hover:bg-surface-muted"
              aria-label="Admin dashboard"
              title="Admin dashboard"
            >
              <ShieldCheck className="h-[18px] w-[18px] stroke-[1.75]" />
            </Link>
          )}

          {workLink && (
            <Link
              href={workLink.href}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-ink transition hover:bg-surface-muted"
              aria-label={workLink.label}
              title={workLink.label}
            >
              <workLink.icon className="h-[18px] w-[18px] stroke-[1.75]" />
            </Link>
          )}

          {showProfile && (
            <button
              type="button"
              onClick={() => (isSignedIn ? router.push("/account") : openAuth("login"))}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-ink transition hover:bg-surface-muted"
              aria-label={isSignedIn ? "My account" : "Log in to your account"}
              title={isSignedIn ? "My account" : "Log in"}
            >
              <User className="h-[18px] w-[18px] stroke-[1.75]" />
            </button>
          )}

          {!isPartner && (
          <button
            type="button"
            onClick={() => (isSignedIn ? router.push("/likes") : openAuth("login"))}
            className="relative inline-flex h-9 w-9 items-center justify-center rounded-full transition hover:bg-surface-muted"
            aria-label={isSignedIn ? "My liked products" : "Log in to see your likes"}
          >
            <Heart className="h-[18px] w-[18px] fill-red-600 text-red-600" />
            {mounted && isSignedIn && likeCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
                {likeCount}
              </span>
            )}
          </button>
          )}

          {!isPartner && (
          <button
            type="button"
            onClick={openDrawer}
            className="relative inline-flex h-9 w-9 items-center justify-center rounded-full text-ink transition hover:bg-surface-muted"
            aria-label="Open shopping bag"
          >
            <ShoppingBag className="h-[18px] w-[18px] stroke-[1.75]" />
            {mounted && cartCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-ink px-1 text-[10px] font-bold text-white">
                {cartCount}
              </span>
            )}
          </button>
          )}
        </div>
      </div>

      {/* Expandable Search Bar */}
      {searchOpen && (
        <div className="border-t border-[#ECE8E1] bg-surface px-4 py-3 sm:px-6 lg:px-10">
          <form
            onSubmit={handleSearchSubmit}
            className="mx-auto flex max-w-2xl items-center gap-2"
          >
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search dresses, overshirts, loafers, bags, sunglasses..."
              autoFocus
              className="h-10 flex-1 rounded-md border border-border-subtle bg-canvas px-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-ink focus:outline-none"
            />
            <button
              type="submit"
              className="h-10 rounded-md bg-ink px-5 text-xs font-semibold tracking-wide text-white transition hover:bg-[#2A2A2A]"
            >
              Search
            </button>
            <button
              type="button"
              onClick={() => setSearchOpen(false)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-md text-ink-muted hover:bg-surface-muted hover:text-ink"
              aria-label="Close search"
            >
              <X className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <nav
          aria-label="Mobile navigation"
          className="border-t border-[#ECE8E1] bg-surface px-4 py-4 md:hidden"
        >
          <ul className="space-y-1">
            {links.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="block rounded-lg px-3 py-2.5 text-sm font-medium text-ink hover:bg-surface-muted"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </header>
  );
}
