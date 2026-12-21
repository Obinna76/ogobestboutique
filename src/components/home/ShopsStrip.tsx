import Image from "next/image";
import Link from "next/link";
import { listApprovedShops } from "@/lib/sellers/shops";

/** Every approved seller shop with a photo, as a horizontal strip. Renders nothing when there are none. */
export async function ShopsStrip() {
  const shops = await listApprovedShops();
  if (shops.length === 0) return null;

  return (
    <section id="shops" className="bg-surface py-12 sm:py-14">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
        <div className="text-center">
          <p className="text-[11px] font-semibold tracking-[0.22em] text-[#6E6A63] uppercase">Our sellers</p>
          <h2 className="mt-2 font-sans text-2xl font-extrabold tracking-tight text-[#111111] sm:text-3xl">
            Shop by boutique
          </h2>
        </div>

        <ul className="mt-8 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-4 [scrollbar-width:thin]">
          {shops.map((shop) => (
            <li key={shop.id} className="w-56 shrink-0 snap-start sm:w-64">
              <Link
                href={`/seller/${shop.slug}`}
                className="group block overflow-hidden rounded-2xl border border-[#ECE8E1] bg-white transition duration-300 hover:-translate-y-1 hover:shadow-[0_14px_30px_rgba(0,0,0,0.08)]"
              >
                <div className="relative aspect-[4/3] bg-[#EFEDE8]">
                  <Image
                    src={shop.imageUrl}
                    alt={shop.imageAlt || shop.name}
                    fill
                    sizes="256px"
                    className="object-cover transition duration-500 group-hover:scale-105"
                  />
                </div>
                <div className="p-4">
                  <p className="truncate font-display text-base font-bold text-[#111111]">{shop.name}</p>
                  {shop.location && <p className="mt-1 text-xs text-[#6E6A63]">{shop.location}</p>}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
