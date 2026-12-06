import { ShieldCheck, Store, Truck } from "lucide-react";

const TRUST_ITEMS = [
  {
    icon: Truck,
    title: "Enugu & Nationwide Delivery",
    subtitle: "Rider dispatch & interstate tracking",
  },
  {
    icon: Store,
    title: "In-Store Pickup Available",
    subtitle: "Ogbete Market, Mon–Sat 8 AM–4 PM",
  },
  {
    icon: ShieldCheck,
    title: "Secure Payment",
    subtitle: "Paystack, Bank Transfer & Pay on Pickup",
  },
];

export function TrustStrip() {
  return (
    <section className="bg-surface py-10">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
        <div className="grid grid-cols-1 divide-y divide-[#E6E1D8] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          {TRUST_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="flex items-center justify-center gap-3.5 px-6 py-5 sm:py-3"
              >
                <Icon className="h-6 w-6 shrink-0 stroke-[1.5] text-[#111111]" />
                <div>
                  <p className="text-xs font-bold text-[#111111] sm:text-[13px]">
                    {item.title}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#6E6A63] sm:text-xs">
                    {item.subtitle}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
