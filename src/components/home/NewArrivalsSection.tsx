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

              {/*
                Scrolling row. Always on mobile and tablet. On desktop only when
                there are more than 4 items: 4 cards show in full and the 5th peeks in.
              */}
              <div
                className={`-mx-4 mt-4 snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 scroll-px-4 [scrollbar-width:none] sm:-mx-6 sm:px-6 lg:gap-6 [&::-webkit-scrollbar]:hidden ${
                  items.length > 4 ? "flex" : "flex lg:hidden"
                }`}
              >
                {items.map((product) => (
                  <div
                    key={product.id}
                    className={`shrink-0 snap-start w-[72%] sm:w-[45%] ${
                      items.length > 4 ? "lg:w-[calc((100%-6rem)/4.5)]" : ""
                    }`}
                  >
                    <ProductCard product={product} />
                  </div>
                ))}
              </div>

              {/* Desktop grid, used when there are 4 or fewer items. */}
              {items.length <= 4 && (
                <div className="mt-4 hidden grid-cols-4 gap-x-6 gap-y-10 lg:grid">
                  {items.map((product) => (
                    <ProductCard key={product.id} product={product} />
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
