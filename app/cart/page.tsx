
"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";

import { useCart } from "@/components/CartProvider";
import ProductRow from "@/components/ProductRow";
import RecentlyViewed from "@/components/RecentlyViewed";
import { FREE_DELIVERY_MIN } from "@/lib/delivery";
import { topSelling } from "@/lib/products";

type CartProduct = {
  id: number;
  name: string;
  description: string;
  category: string;
  price: number;
  oldPrice?: number;
  rating?: number;
  reviews?: number;
  stock: number;
  emoji: string;
  images: {
    url: string;
    alt: string;
    position: number;
  }[];
};

type ProductApiResponse = {
  success: boolean;
  products?: CartProduct[];
  error?: string;
};

const money = (amount: number) =>
  `GH₵ ${amount.toLocaleString("en-GH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export default function CartPage() {
  const router = useRouter();

  const {
    lines,
    ready,
    count,
    setQty,
    remove,
    clear,
    limitFor,
  } = useCart();

  const [products, setProducts] = useState<
    Record<number, CartProduct>
  >({});

  const [loadedKey, setLoadedKey] = useState("");
  const [loadError, setLoadError] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [checking, setChecking] = useState(false);

  const ids = useMemo(
    () =>
      lines
        .map((line) => line.id)
        .sort((a, b) => a - b)
        .join(","),
    [lines]
  );

  useEffect(() => {
    if (!ready || !ids) return;

    let cancelled = false;

    async function loadProducts() {
      try {
        const response = await fetch(
          `/api/products?ids=${encodeURIComponent(ids)}`,
          { cache: "no-store" }
        );

        const data =
          (await response.json()) as ProductApiResponse;

        if (
          !response.ok ||
          !data.success ||
          !data.products
        ) {
          throw new Error(
            data.error || "Unable to load cart products."
          );
        }

        if (cancelled) return;

        const productMap: Record<number, CartProduct> = {};

        for (const product of data.products) {
          productMap[product.id] = product;
        }

        setProducts(productMap);
        setLoadError(false);
        setLoadedKey(ids);
      } catch (error) {
        if (cancelled) return;

        console.error("Cart product loading error:", error);

        setProducts({});
        setLoadError(true);
        setLoadedKey(ids);
      }
    }

    void loadProducts();

    return () => {
      cancelled = true;
    };
  }, [ids, ready, retryCount]);

  const items = useMemo(
    () =>
      lines.map((line) => ({
        id: line.id,
        qty: line.qty,
        product: products[line.id] ?? null,
      })),
    [lines, products]
  );

  const validItems = items.filter(
    (
      item
    ): item is {
      id: number;
      qty: number;
      product: CartProduct;
    } => item.product !== null
  );

  const unavailableItems = items.filter(
    (item) => item.product === null
  );

  const itemsTotal = validItems.reduce(
    (sum, item) =>
      sum + item.product.price * item.qty,
    0
  );

  const savings = validItems.reduce(
    (sum, item) =>
      sum +
      Math.max(
        0,
        (item.product.oldPrice ?? item.product.price) -
          item.product.price
      ) *
        item.qty,
    0
  );

  const overStockItems = validItems.filter(
    (item) => item.qty > item.product.stock
  );

  const outOfStockItems = validItems.filter(
    (item) => item.product.stock <= 0
  );

  const cannotCheckout =
    unavailableItems.length > 0 ||
    overStockItems.length > 0 ||
    outOfStockItems.length > 0 ||
    validItems.length === 0;

  const missing = Math.max(
    0,
    FREE_DELIVERY_MIN - itemsTotal
  );

  const progress =
    FREE_DELIVERY_MIN > 0
      ? Math.min(
          100,
          (itemsTotal / FREE_DELIVERY_MIN) * 100
        )
      : 100;

  const checkout = useCallback(async () => {
    if (cannotCheckout || checking) return;

    setChecking(true);

    try {
      const response = await fetch("/api/auth/me", {
        cache: "no-store",
      });

      const data = await response.json();

      router.push(
        data.user
          ? "/checkout"
          : "/login?next=/checkout"
      );
    } catch {
      router.push("/login?next=/checkout");
    } finally {
      setChecking(false);
    }
  }, [cannotCheckout, checking, router]);

  if (!ready) {
    return (
      <main className="mx-auto w-full max-w-6xl flex-1 p-3 sm:p-4">
        <p className="text-gray-600">
          Loading your cart...
        </p>
      </main>
    );
  }

  if (lines.length === 0) {
    return (
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-4 p-3 sm:p-4">
        <div className="rounded-xl bg-white px-4 py-10 text-center shadow-sm sm:p-10">
          <p aria-hidden="true" className="text-6xl">
            🛒
          </p>

          <h1 className="mt-4 text-2xl font-bold">
            Your cart is empty
          </h1>

          <p className="mt-2 text-sm text-gray-600 sm:text-base">
            Browse our products and add what you like.
          </p>

          <Link
            href="/"
            className="mt-6 inline-flex min-h-11 items-center justify-center rounded-lg bg-green-700 px-6 py-2.5 font-semibold text-white hover:bg-green-800"
          >
            Start shopping
          </Link>
        </div>

        <RecentlyViewed />
      </main>
    );
  }

  if (loadedKey !== ids && !loadError) {
    return (
      <main className="mx-auto w-full max-w-6xl flex-1 p-3 sm:p-4">
        <p className="text-gray-600">
          Loading your product information...
        </p>
      </main>
    );
  }

  if (loadError) {
    return (
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-4 p-3 sm:p-4">
        <div className="rounded-xl bg-white p-5 text-center shadow-sm sm:p-8">
          <h1 className="text-xl font-bold">
            Unable to load your cart products
          </h1>

          <p className="mt-2 text-sm text-gray-600">
            Please check your connection and try again.
            Your cart contents have not been deleted.
          </p>

          <button
            type="button"
            onClick={() => {
              setLoadedKey("");
              setLoadError(false);
              setRetryCount((value) => value + 1);
            }}
            className="mt-5 min-h-11 rounded-lg bg-green-700 px-6 py-2.5 font-semibold text-white hover:bg-green-800"
          >
            Try again
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 space-y-4 px-3 py-4 sm:p-4">
      <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section className="min-w-0 overflow-hidden rounded-xl bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b px-3 py-4 sm:px-5">
            <h1 className="text-xl font-bold">
              Cart ({count})
            </h1>

            <button
              type="button"
              onClick={clear}
              className="min-h-9 text-sm font-medium text-red-700 underline"
            >
              Clear cart
            </button>
          </div>

          <ul>
            {items.map(({ id, product, qty }) => {
              if (!product) {
                return (
                  <li
                    key={id}
                    className="flex flex-wrap items-center justify-between gap-3 border-b px-3 py-5 last:border-b-0 sm:px-5"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-gray-800">
                        Product #{id}
                      </p>

                      <p className="mt-1 break-words text-sm text-red-700">
                        This product is unavailable or no longer active.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => remove(id)}
                      className="min-h-10 shrink-0 text-sm font-medium text-red-700 underline"
                    >
                      Remove
                    </button>
                  </li>
                );
              }

              const discount =
                product.oldPrice &&
                product.oldPrice > product.price
                  ? Math.round(
                      ((product.oldPrice - product.price) /
                        product.oldPrice) *
                        100
                    )
                  : 0;

              const few =
                product.stock > 0 &&
                product.stock <= 3;

              const exceedsStock =
                qty > product.stock;

              const image = product.images
                ?.slice()
                .sort((a, b) => a.position - b.position)[0];

              const maxQuantity = Math.min(
                limitFor(product.id),
                product.stock
              );

              return (
                <li
                  key={product.id}
                  className="flex min-w-0 gap-3 border-b px-3 py-4 last:border-b-0 sm:gap-4 sm:px-5 sm:py-5"
                >
                  <Link
                    href={`/products/${product.id}`}
                    aria-label={`View ${product.name}`}
                    className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-gray-100 sm:h-20 sm:w-20"
                  >
                    {image?.url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={image.url}
                        alt={image.alt || product.name}
                        className="h-full w-full object-contain"
                      />
                    ) : (
                      <span
                        aria-hidden="true"
                        className="text-3xl sm:text-4xl"
                      >
                        {product.emoji || "📦"}
                      </span>
                    )}
                  </Link>

                  <div className="min-w-0 flex-1">
                    <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:justify-between sm:gap-3">
                      <div className="min-w-0">
                        <Link
                          href={`/products/${product.id}`}
                          className="block break-words text-sm font-medium hover:underline sm:text-base"
                        >
                          {product.name}
                        </Link>

                        {few && (
                          <p className="mt-1 text-xs text-amber-700">
                            Only {product.stock} left
                          </p>
                        )}

                        {product.stock <= 0 && (
                          <p className="mt-1 text-xs text-red-700">
                            Out of stock
                          </p>
                        )}

                        {exceedsStock &&
                          product.stock > 0 && (
                            <p className="mt-1 break-words text-xs text-red-700">
                              Only {product.stock} available.
                              Please reduce the quantity.
                            </p>
                          )}
                      </div>

                      <div className="shrink-0 text-left sm:text-right">
                        <p className="text-base font-bold sm:text-lg">
                          {money(product.price)}
                        </p>

                        {discount > 0 &&
                          product.oldPrice && (
                            <p className="text-xs">
                              <span className="text-gray-400 line-through">
                                {money(product.oldPrice)}
                              </span>{" "}
                              <span className="rounded bg-orange-100 px-1.5 py-0.5 font-semibold text-orange-700">
                                -{discount}%
                              </span>
                            </p>
                          )}
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => remove(product.id)}
                        className="flex min-h-10 items-center gap-1 text-sm font-medium text-red-700"
                      >
                        <span aria-hidden="true">
                          🗑️
                        </span>
                        Remove
                      </button>

                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          aria-label={`Decrease quantity of ${product.name}`}
                          disabled={qty <= 1}
                          onClick={() =>
                            setQty(product.id, qty - 1)
                          }
                          className="flex h-9 w-9 items-center justify-center rounded-lg bg-gray-200 text-lg disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          −
                        </button>

                        <span
                          className="w-6 text-center text-sm font-semibold"
                          aria-live="polite"
                        >
                          {qty}
                        </span>

                        <button
                          type="button"
                          aria-label={`Increase quantity of ${product.name}`}
                          disabled={
                            product.stock <= 0 ||
                            qty >= maxQuantity
                          }
                          onClick={() =>
                            setQty(product.id, qty + 1)
                          }
                          className="flex h-9 w-9 items-center justify-center rounded-lg bg-green-700 text-lg text-white disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        {/* Cart summary */}
        <aside className="h-fit min-w-0 rounded-xl bg-white shadow-sm lg:sticky lg:top-24">
          <h2 className="border-b px-4 py-3 text-xs font-bold tracking-wide text-gray-700 sm:px-5">
            CART SUMMARY
          </h2>

          <dl className="space-y-3 px-4 py-4 text-sm sm:px-5">
            <div className="flex justify-between gap-3">
              <dt>Items ({count})</dt>
              <dd className="text-right">
                {money(itemsTotal)}
              </dd>
            </div>

            {savings > 0 && (
              <div className="flex justify-between gap-3 text-green-700">
                <dt>You save</dt>
                <dd className="text-right">
                  {money(savings)}
                </dd>
              </div>
            )}

            <div className="flex justify-between gap-3 border-t pt-3 text-base font-bold">
              <dt>Subtotal</dt>
              <dd className="text-right">
                {money(itemsTotal)}
              </dd>
            </div>
          </dl>

          <div className="border-t px-4 py-4 text-xs text-gray-600 sm:px-5">
            {missing > 0 ? (
              <p className="break-words">
                Add {money(missing)} more to reach free delivery
              </p>
            ) : (
              <p className="font-semibold text-green-700">
                You qualify for free delivery
              </p>
            )}

            <div
              className="mt-2 h-2 overflow-hidden rounded-full bg-gray-200"
              role="progressbar"
              aria-label="Free delivery progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(progress)}
            >
              <div
                className="h-full rounded-full bg-green-600 transition-all"
                style={{ width: `${progress}%` }}
              />
            </div>

            <p className="mt-2 text-gray-400">
              Demo threshold. Final delivery fee is set at checkout.
            </p>
          </div>

          {(unavailableItems.length > 0 ||
            overStockItems.length > 0 ||
            outOfStockItems.length > 0) && (
            <div className="border-t px-4 py-3 text-xs text-red-700 sm:px-5">
              Please resolve unavailable products or stock quantity issues before checkout.
            </div>
          )}

          <div className="border-t p-4">
            <button
              type="button"
              onClick={checkout}
              disabled={checking || cannotCheckout}
              className="min-h-12 w-full rounded-lg bg-green-700 px-4 py-3 text-sm font-semibold text-white transition hover:bg-green-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 sm:text-base"
            >
              {checking
                ? "Please wait..."
                : cannotCheckout
                  ? "Resolve cart issues"
                  : `Checkout (${money(itemsTotal)})`}
            </button>

            <Link
              href="/"
              className="mt-3 flex min-h-10 items-center justify-center text-sm font-medium text-green-700 underline"
            >
              Continue shopping
            </Link>
          </div>
        </aside>
      </div>

      <RecentlyViewed />

      <ProductRow
        title="Top selling items"
        href="/category/appliances"
        products={topSelling}
      />
    </main>
  );
}
