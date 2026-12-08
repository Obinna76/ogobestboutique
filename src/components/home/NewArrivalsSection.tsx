import { getPublishedProducts } from "@/lib/data/products";
import { ProductCard } from "@/components/shop/ProductCard";
import { CATEGORIES } from "@/lib/constants/store";
import type { Product } from "@/types/store";

const PER_CATEGORY_LIMIT = 6;

export async function NewArrivalsSection() {
  const products = await getPublishedProducts();
  const arrivals = products.filter((p) => p.isNewArrival);

  // One group per category, in the order defined in CATEGORIES.
  const groups = CATEGORIES.map((category) => ({
    category,
    items: arrivals
      .filter((p) => p.category === category.slug)
      .slice(0, PER_CATEGORY_LIMIT) as Product[],
  })).filter((group) => group.items.length > 0);

  return (
    <section id="new-arrivals" className="bg-surface py-14 sm:py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
        <div className="text-center">
          <p className="text-[11px] font-semibold tracking-[0.22em] text-[#6E6A63] uppercase">
            NEW ARRIVALS
          </p>
          <h2 className="mt-2 font-sans text-2xl font-extrabold tracking-tight text-[#111111] sm:text-3xl">
            Fresh Styles, Just In
          </h2>
          <p className="mt-2 text-xs text-[#6E6A63] sm:text-sm">
            Discover the latest pieces designed for a modern wardrobe.
          </p>
        </div>

        <div className="mt-10 space-y-12">
          {groups.map(({ category, items }) => (
            <div key={category.slug}>
              <h3 className="font-sans text-lg font-bold text-[#111111] sm:text-xl">
                {category.name}
              </h3>

              {/* Mobile & tablet: one horizontal scrolling row. The next card peeks in so users know to swipe. */}
              <div className="-mx-4 mt-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 scroll-px-4 [scrollbar-width:none] sm:-mx-6 sm:px-6 lg:hidden [&::-webkit-scrollbar]:hidden">
                {items.map((product) => (
                  <div
                    key={product.id}
                    className="w-[72%] shrink-0 snap-start sm:w-[45%]"
                  >
                    <ProductCard product={product} />
                  </div>
                ))}
              </div>

              {/* Desktop: a grid, no sideways scrolling. */}
              <div className="mt-4 hidden grid-cols-4 gap-x-6 gap-y-10 lg:grid">
                {items.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
