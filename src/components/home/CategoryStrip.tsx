import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { CATEGORIES } from "@/lib/constants/store";
import type { CategorySlug } from "@/types/store";

const CATEGORY_IMAGES: Record<CategorySlug, string> = {
  "womens-wear": "/images/cat-womens.jpg",
  "mens-wear": "/images/cat-mens.jpg",
  shoes: "/images/cat-shoes.jpg",
  bags: "/images/cat-bags.svg",
  accessories: "/images/cat-accessories.svg",
};

export function CategoryStrip() {
  return (
    <section id="categories" className="bg-surface py-8 sm:py-10">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-5 lg:gap-4">
          {CATEGORIES.map((category, index) => (
            <Link
              key={category.slug}
              href={`/shop?category=${category.slug}`}
              className={`group relative aspect-[16/10] overflow-hidden rounded-xl bg-[#EAE6DE] ${
                index === 4 ? "col-span-2 sm:col-span-1" : ""
              }`}
            >
              <Image
                src={CATEGORY_IMAGES[category.slug]}
                alt={category.name}
                fill
                sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
                className="object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 flex items-center justify-between px-4 py-3 text-white">
                <span className="text-xs font-semibold tracking-wide sm:text-sm">
                  {category.name}
                </span>
                <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
