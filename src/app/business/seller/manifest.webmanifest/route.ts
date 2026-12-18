import { manifestResponse } from "@/lib/business/app-manifest";

export const dynamic = "force-static";

/** Web app manifest for the seller workspace, so it can be installed on a phone. */
export function GET() {
  return manifestResponse("seller");
}
