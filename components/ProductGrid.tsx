
import type { Product } from "@/lib/products";
import ProductCard from "./ProductCard";

export default function ProductGrid({
  products,
}: {
  products: Product[];
}) {
  if (products.length === 0) {
    return (
      <p className="rounded-xl bg-white p-6 text-center text-sm text-gray-600 sm:p-8 sm:text-base">
        No products here yet. Please check back soon.
      </p>
    );
  }

  return (
    <div className="grid min-w-0 grid-cols-2 justify-items-center gap-2.5 sm:grid-cols-3 sm:gap-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
      {products.map((product) => (
        <ProductCard key={product.id} product={product} variant="grid" />
      ))}
    </div>
  );
}
