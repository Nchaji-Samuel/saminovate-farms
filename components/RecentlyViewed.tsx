
"use client";

import { useSyncExternalStore } from "react";
import { allProducts, type Product } from "@/lib/products";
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

export default function RecentlyViewed() {
  const snapshot = useSyncExternalStore(
    subscribeToRecent,
    getRecentSnapshot,
    getServerSnapshot
  );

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

  const items = ids
    .map((id) => allProducts.find((product) => product.id === id))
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
