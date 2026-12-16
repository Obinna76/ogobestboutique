import { redirect } from "next/navigation";

/** The seller workspace moved to /business/seller. Old links still work. */
export default function LegacySellerPage() {
  redirect("/business/seller");
}
