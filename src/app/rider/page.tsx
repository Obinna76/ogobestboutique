import { redirect } from "next/navigation";

/** The rider workspace moved to /partner/rider. Old links still work. */
export default function LegacyRiderPage() {
  redirect("/partner/rider");
}
