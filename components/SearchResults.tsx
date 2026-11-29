
"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import ProductGrid from "./ProductGrid";
import { allProducts, categories } from "@/lib/products";
import type { Product } from "@/lib/products";

type Sort = "relevance" | "low" | "high";

type ProductsApiResponse = {
  success: boolean;
  products?: Product[];
  error?: string;
};

export default function SearchResults() {
  const params = useSearchParams();
  const q = (params.get("q") ?? "").trim().slice(0, 100);

  const [sort, setSort] = useState<Sort>("relevance");
  const [databaseProducts, setDatabaseProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);

  const matches = useMemo(() => {
    const terms = q.toLowerCase().split(/\s+/).filter(Boolean);

    if (terms.length === 0) {
      return [];
    }

    return allProducts.filter((product) => {
      const catName =
        categories.find((category) => category.slug === product.category)
          ?.name ?? "";

      const haystack = `${product.name} ${catName}`.toLowerCase();

      return terms.every((term) => haystack.includes(term));
    });
  }, [q]);

  useEffect(() => {
    let cancelled = false;

    async function loadDatabaseProducts() {
      const ids = matches.map((product) => product.id);

      if (ids.length === 0) {
        setDatabaseProducts([]);
        setLoading(false);
        return;
      }

      setLoading(true);

      try {
        const response = await fetch(
          `/api/products?ids=${ids.join(",")}`,
          { cache: "no-store" }
        );

        const data: ProductsApiResponse = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(data.error || "Unable to load products.");
        }

        if (!cancelled) {
          setDatabaseProducts(data.products ?? []);
        }
      } catch (error) {
        console.error("Search product loading error:", error);

        if (!cancelled) {
          setDatabaseProducts([]);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadDatabaseProducts();

    return () => {
      cancelled = true;
    };
  }, [matches]);

  const databaseProductsById = new Map(
    databaseProducts.map((product) => [product.id, product])
  );

  const results = matches
    .map((product) => databaseProductsById.get(product.id) ?? product)
    .sort((a, b) => {
      if (sort === "low") return a.price - b.price;
      if (sort === "high") return b.price - a.price;
      return 0;
    });

  if (!q) {
    return (
      <div className="min-w-0 space-y-4">
        <p className="text-sm leading-relaxed text-gray-700 sm:text-base">
          Type something in the search box above, or browse a category:
        </p>

        <div className="flex flex-wrap gap-2">
          {categories.map((category) => (
            <Link
              key={category.slug}
              href={`/category/${category.slug}`}
              className="rounded-full bg-white px-3 py-2 text-xs shadow-sm transition hover:shadow sm:px-4 sm:text-sm"
            >
              {category.name}
            </Link>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="min-w-0 space-y-4">
      <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="min-w-0 break-words text-sm text-gray-700 sm:text-base">
          {matches.length}{" "}
          {matches.length === 1 ? "result" : "results"} for{" "}
          <strong>&ldquo;{q}&rdquo;</strong>
        </p>

        <label className="flex w-full flex-col gap-1 text-sm sm:w-auto sm:flex-row sm:items-center">
          <span className="font-medium text-gray-700">Sort by</span>

          <select
            value={sort}
            onChange={(event) => setSort(event.target.value as Sort)}
            className="min-h-11 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 outline-none focus:ring-2 focus:ring-green-600 sm:w-auto"
          >
            <option value="relevance">Relevance</option>
            <option value="low">Price: low to high</option>
            <option value="high">Price: high to low</option>
          </select>
        </label>
      </div>

      {loading && (
        <p
          role="status"
          className="text-sm text-gray-500"
        >
          Updating product information...
        </p>
      )}

      {matches.length === 0 ? (
        <p className="rounded-xl bg-white p-6 text-center text-sm leading-relaxed text-gray-600 sm:p-8 sm:text-base">
          No products matched your search. Try a different word, or browse
          the categories above.
        </p>
      ) : (
        <ProductGrid products={results} />
      )}
    </div>
  );
}
