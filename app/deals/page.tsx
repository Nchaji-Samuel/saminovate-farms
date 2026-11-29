import FlashCountdown from "@/components/FlashCountdown";
import ProductGrid from "@/components/ProductGrid";
import { flashSales } from "@/lib/products";

export default function DealsPage() {
  return (
    <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 p-4">
      <section className="flex flex-wrap items-center gap-4 rounded-xl bg-red-700 p-6 text-white">
        <h1 className="text-3xl font-bold">Flash Sales</h1>
        <FlashCountdown />
      </section>
      <ProductGrid products={flashSales} />
    </main>
  );
}