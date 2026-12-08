"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import type { Product } from "@/lib/products";
import { getRecentIds } from "@/lib/recent";
import ProductCard from "./ProductCard";

const RECENT_EVENT = "sf-recently-viewed-change";

function getRecentSnapshot(): string {
  if (typeof window === "undefined") {
    return "[]";
  }

  try {
    return JSON.stringify(getRecentIds());
  } catch {
    return "[]";
  }
}

function getServerSnapshot(): string {
  return "[]";
}

function subscribeToRecent(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener("focus", callback);
  window.addEventListener("pageshow", callback);
  window.addEventListener(RECENT_EVENT, callback);

  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("focus", callback);
    window.removeEventListener("pageshow", callback);
    window.removeEventListener(RECENT_EVENT, callback);
  };
}

type ProductsApiResponse = {
  success: boolean;
  products?: Product[];
  error?: string;
};

export default function RecentlyViewed() {
  const snapshot = useSyncExternalStore(
    subscribeToRecent,
    getRecentSnapshot,
    getServerSnapshot
  );

  const [products, setProducts] = useState<Record<number, Product>>({});

  let ids: number[] = [];

  try {
    const parsed: unknown = JSON.parse(snapshot);

    if (Array.isArray(parsed)) {
      ids = parsed.filter(
        (id): id is number =>
          typeof id === "number" && Number.isFinite(id)
      );
    }
  } catch {
    ids = [];
  }

  const idsKey = ids.join(",");

  useEffect(() => {
    let cancelled = false;

    if (!idsKey) {
      return;
    }

    async function loadProducts() {
      try {
        const response = await fetch(
          `/api/products?ids=${encodeURIComponent(idsKey)}`,
          { cache: "no-store" }
        );

        const data: ProductsApiResponse = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(data.error || "Unable to load products.");
        }

        if (cancelled) return;

        const productMap: Record<number, Product> = {};

        for (const product of data.products ?? []) {
          productMap[product.id] = product;
        }

        setProducts(productMap);
      } catch (error) {
        console.error("Recently viewed loading error:", error);

        if (!cancelled) {
          setProducts({});
        }
      }
    }

    void loadProducts();

    return () => {
      cancelled = true;
    };
  }, [idsKey]);

  // Preserve the user's actual viewing order (most recent first),
  // and silently drop any product that no longer exists or is inactive.
  const items = ids
    .map((id) => products[id])
    .filter((product): product is Product => Boolean(product));

  if (items.length === 0) return null;

  return (
    <section className="min-w-0 overflow-hidden rounded-xl bg-zinc-700 p-3 sm:p-5">
      <h2 className="mb-3 text-lg font-bold text-white sm:mb-4 sm:text-2xl">
        Recently viewed
      </h2>

      <div
        aria-label="Recently viewed products"
        className="flex min-w-0 snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain pb-3"
      >
        {items.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </section>
  );
}