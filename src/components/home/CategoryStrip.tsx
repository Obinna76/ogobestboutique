import Link from "next/link";
import { CATEGORIES } from "@/lib/constants/store";

export function CategoryStrip() {
  return (
    <section id="categories" className="border-y border-[#ECE8E1] bg-surface py-6 sm:py-8">
      <nav
        aria-label="Shop by category"
        className="mx-auto flex max-w-7xl snap-x snap-mandatory gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:justify-center sm:gap-3 sm:px-6 lg:px-10 [&::-webkit-scrollbar]:hidden"
      >
        {CATEGORIES.map((category, index) => (
          <Link
            key={category.slug}
            href={`/shop?category=${category.slug}`}
            className="group flex shrink-0 snap-start items-baseline gap-2 rounded-full px-4 py-2.5 text-ink transition-colors duration-300 hover:bg-ink hover:text-white sm:px-5"
          >
            <span className="font-display text-[10px] font-semibold text-ink-muted tabular-nums transition-colors group-hover:text-white/60">
              0{index + 1}
            </span>
            <span className="whitespace-nowrap font-display text-sm font-bold tracking-wide uppercase sm:text-base">
              {category.name}
            </span>
          </Link>
        ))}
      </nav>
    </section>
  );
}
