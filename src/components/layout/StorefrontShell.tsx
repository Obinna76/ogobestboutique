"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { AuthModal } from "@/components/account/AuthModal";
import { WelcomeModal } from "@/components/account/WelcomeModal";
import { PromoBanner } from "@/components/layout/PromoBanner";
import { useAccountStore } from "@/lib/store/account-store";

export function StorefrontShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAdminRoute = pathname.startsWith("/admin");
  const isPartnerRoute = pathname.startsWith("/business");

  useEffect(() => useAccountStore.getState().init(), []);

  if (isAdminRoute) {
    return <div className="min-h-screen bg-[#F7F5F2] text-ink">{children}</div>;
  }

  // Partner workspaces (riders, sellers, collection officers) have their own top nav, no storefront chrome.
  if (isPartnerRoute) {
    return (
      <>
        {children}
        <AuthModal />
      </>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-surface text-ink">
      <PromoBanner />
      <Navbar />
      <div className="flex-1">{children}</div>
      <Footer />
      <CartDrawer />
      <AuthModal />
      <WelcomeModal />
    </div>
  );
}
