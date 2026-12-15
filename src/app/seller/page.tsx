import { redirect } from "next/navigation";

/** The seller workspace moved to /partner/seller. Old links still work. */
export default function LegacySellerPage() {
  redirect("/partner/seller");
}
