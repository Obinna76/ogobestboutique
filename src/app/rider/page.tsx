import { redirect } from "next/navigation";

/** The rider workspace moved to /business/rider. Old links still work. */
export default function LegacyRiderPage() {
  redirect("/business/rider");
}
