import Image from "next/image";
import Link from "next/link";

export function CollectionBanner() {
  return (
    <section className="bg-surface py-6 sm:py-8">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
        <div className="relative grid items-center overflow-hidden rounded-2xl bg-[#EFECE6] lg:grid-cols-12">
          {/* Subtle curved backdrop accent */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 right-[-8%] h-[145%] w-[64%] rounded-full bg-[#E5E0D6]/70"
          />

          <div className="relative z-10 px-6 py-12 sm:px-12 lg:col-span-6 lg:py-16">
            <p className="text-[11px] font-semibold tracking-[0.22em] text-[#6E6A63] uppercase">
              OUR COLLECTION
            </p>
            <h2 className="mt-3 font-sans text-3xl font-extrabold leading-[1.06] tracking-[-0.025em] text-[#111111] uppercase sm:text-4xl">
              BUILT FOR
              <br />
              EVERYDAY
              <br />
              MOVEMENT
            </h2>
            <p className="mt-3 max-w-sm text-xs leading-relaxed text-[#5D5952] sm:text-sm">
              Versatile boutique pieces that move with your lifestyle — ready
              for Ogbete Market pickup or delivery across Nigeria.
            </p>
            <div className="mt-6">
              <Link
                href="/shop"
                className="inline-flex items-center rounded-[4px] border border-[#111111]/45 px-5 py-2.5 text-xs font-semibold tracking-wide text-[#111111] transition hover:border-[#111111] hover:bg-white/60"
              >
                Explore Collection
              </Link>
            </div>
          </div>

          <div className="relative aspect-[16/10] w-full lg:col-span-6 lg:aspect-auto lg:h-[360px]">
            <Image
              src="/images/editorial-banner.jpg"
              alt="OgoBest Boutique everyday collection look"
              fill
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="object-cover object-top"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-0 hidden w-20 bg-gradient-to-r from-[#EFECE6] to-transparent lg:block"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
