import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

/** Phones only: darkens the lower part of the photo so the white copy over it reads clearly. */
const MOBILE_SCRIM =
  "linear-gradient(to top, rgba(17,17,17,0.88) 0%, rgba(17,17,17,0.62) 32%, rgba(17,17,17,0.18) 58%, rgba(17,17,17,0) 72%)";

/**
 * Phones: a full-bleed photo is the first thing on screen, with the copy anchored to its lower edge
 * in white over a dark fade, clear of the models' faces.
 * Desktop: copy on the left, the photo blended over the stone arch on the right.
 */
export function HeroSection() {
  return (
    <section className="relative overflow-hidden bg-[#F7F5F2]">
      {/* Large warm-stone curved dome arch behind the editorial lookbook (desktop) */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 620"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 hidden h-full w-full lg:block"
      >
        <path
          d="M275 620 C 365 280, 685 24, 1080 24 C 1265 24, 1385 95, 1440 185 L 1440 620 Z"
          fill="#E2DDD5"
        />
      </svg>

      <div className="relative mx-auto flex max-w-7xl flex-col lg:min-h-[590px] lg:flex-row lg:items-center lg:justify-between lg:px-10">
        {/* Editorial copy: over the bottom of the photo on phones, beside it on desktop. */}
        <div className="absolute inset-x-0 bottom-0 z-20 px-5 pb-9 sm:px-8 sm:pb-12 lg:relative lg:inset-auto lg:w-[46%] lg:max-w-xl lg:px-0 lg:py-24">
          <p className="text-[11px] font-semibold tracking-[0.22em] text-white/80 uppercase lg:text-[#4E4A43]">
            Modern Essentials
          </p>
          <h1 className="mt-3 font-sans text-[34px] font-extrabold leading-[1.02] tracking-[-0.03em] text-white uppercase sm:text-5xl lg:mt-4 lg:text-[56px] lg:text-[#111111]">
            Timeless
            <br />
            Boutique
            <br />
            Collection
          </h1>
          <p className="mt-3 max-w-[320px] text-sm leading-relaxed text-white/85 sm:text-[15px] lg:mt-4 lg:max-w-[340px] lg:text-[#4D4942]">
            Elevated basics, refined fits, made for everyday life.
          </p>

          <div className="mt-6 grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:items-center lg:mt-8 lg:gap-3.5">
            <Link
              href="/shop"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-[4px] bg-white px-5 text-xs font-semibold tracking-wide text-[#111111] transition hover:bg-[#F2EFEA] lg:h-auto lg:gap-2.5 lg:bg-[#111111] lg:px-6 lg:py-3 lg:text-white lg:hover:bg-[#2A2A2A]"
            >
              Shop Collection
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              href="#new-arrivals"
              className="inline-flex h-12 items-center justify-center rounded-[4px] border border-white/70 px-5 text-xs font-semibold tracking-wide text-white transition hover:bg-white/10 lg:h-auto lg:border-[#111111]/45 lg:bg-[#F7F5F2]/80 lg:px-7 lg:py-3 lg:text-[#111111] lg:hover:border-[#111111] lg:hover:bg-white"
            >
              Explore Looks
            </Link>
          </div>
        </div>

        {/* Editorial portrait: full-bleed on phones, blended over the arch on desktop. */}
        <div className="relative z-10 h-[78svh] max-h-[680px] min-h-[540px] w-full lg:absolute lg:inset-y-0 lg:right-0 lg:h-full lg:max-h-none lg:min-h-0 lg:w-[56%]">
          <div className="relative h-full w-full overflow-hidden lg:[mask-image:linear-gradient(to_right,transparent_0%,rgba(0,0,0,0.85)_14%,black_26%),linear-gradient(to_left,transparent_0%,rgba(0,0,0,0.85)_10%,black_22%)] lg:[mask-composite:intersect] lg:[-webkit-mask-image:linear-gradient(to_right,transparent_0%,rgba(0,0,0,0.85)_14%,black_26%),linear-gradient(to_left,transparent_0%,rgba(0,0,0,0.85)_10%,black_22%)] lg:[-webkit-mask-composite:source-in]">
            <Image
              src="/images/hero-editorial.jpg"
              alt="OgoBest Boutique modern editorial fashion lookbook"
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 56vw"
              className="object-cover object-[center_15%] lg:object-center lg:mix-blend-multiply"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 lg:hidden"
              style={{ backgroundImage: MOBILE_SCRIM }}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
