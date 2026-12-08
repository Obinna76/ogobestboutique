import { getPublishedProducts } from "@/lib/data/products";
import { ProductCard } from "@/components/shop/ProductCard";

export async function NewArrivalsSection() {
  const products = await getPublishedProducts();
  const arrivals = products.filter((p) => p.isNewArrival).slice(0, 6);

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

        <div className="mt-10 grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
          {arrivals.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </div>
    </section>
  );
}
