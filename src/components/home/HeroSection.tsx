import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

export function HeroSection() {
  return (
    <section className="relative overflow-hidden bg-[#F7F5F2]">
      {/* Large warm-stone curved dome arch behind the editorial lookbook */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 620"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        <path
          d="M275 620 C 365 280, 685 24, 1080 24 C 1265 24, 1385 95, 1440 185 L 1440 620 Z"
          fill="#E2DDD5"
        />
      </svg>

      <div className="relative mx-auto flex min-h-[520px] max-w-7xl flex-col justify-between px-4 sm:px-6 lg:min-h-[590px] lg:flex-row lg:items-center lg:px-10">
        {/* Left Editorial Copy */}
        <div className="relative z-20 max-w-xl pt-12 pb-6 sm:pt-16 lg:w-[46%] lg:py-24">
          <p className="text-[11px] font-semibold tracking-[0.22em] text-[#4E4A43] uppercase">
            MODERN ESSENTIALS
          </p>
          <h1 className="mt-4 font-sans text-4xl font-extrabold leading-[1.03] tracking-[-0.03em] text-[#111111] uppercase sm:text-5xl lg:text-[56px]">
            TIMELESS
            <br />
            BOUTIQUE
            <br />
            COLLECTION
          </h1>
          <p className="mt-4 max-w-[340px] text-sm leading-relaxed text-[#4D4942] sm:text-[15px]">
            Elevated basics, refined fits, made for everyday life.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3.5">
            <Link
              href="/shop"
              className="inline-flex items-center gap-2.5 rounded-[4px] bg-[#111111] px-6 py-3 text-xs font-semibold tracking-wide text-white transition hover:bg-[#2A2A2A]"
            >
              Shop Collection
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              href="#new-arrivals"
              className="inline-flex items-center justify-center rounded-[4px] border border-[#111111]/45 bg-[#F7F5F2]/80 px-7 py-3 text-xs font-semibold tracking-wide text-[#111111] transition hover:border-[#111111] hover:bg-white"
            >
              Explore Looks
            </Link>
          </div>
        </div>

        {/* Right Waist-Up Editorial Portrait seamlessly blended over the arch */}
        {/* Full-bleed on phones so the photo reaches both screen edges; the left fade is desktop only. */}
        <div className="relative z-10 -mx-4 h-[390px] w-[calc(100%+2rem)] sm:-mx-6 sm:h-[460px] sm:w-[calc(100%+3rem)] lg:absolute lg:inset-y-0 lg:right-0 lg:mx-0 lg:h-full lg:w-[56%]">
          <div className="relative h-full w-full overflow-hidden lg:[mask-image:linear-gradient(to_right,transparent_0%,rgba(0,0,0,0.85)_14%,black_26%),linear-gradient(to_left,transparent_0%,rgba(0,0,0,0.85)_10%,black_22%)] lg:[mask-composite:intersect] lg:[-webkit-mask-image:linear-gradient(to_right,transparent_0%,rgba(0,0,0,0.85)_14%,black_26%),linear-gradient(to_left,transparent_0%,rgba(0,0,0,0.85)_10%,black_22%)] lg:[-webkit-mask-composite:source-in]">
            <Image
              src="/images/hero-editorial.jpg"
              alt="OgoBest Boutique modern editorial fashion lookbook"
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 56vw"
              className="object-cover object-[75%_center] mix-blend-multiply lg:object-center"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
