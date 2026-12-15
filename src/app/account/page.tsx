import type { Metadata } from "next";
import { AccountPage } from "@/components/account/AccountPage";

export const metadata: Metadata = {
  title: "My account",
  description: "Your OgoBest Boutique details, delivery state and account.",
};

export default function AccountRoute() {
  return <AccountPage />;
}
