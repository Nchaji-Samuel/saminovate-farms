
"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { useCart } from "@/components/CartProvider";
import {
  DEFAULT_REGION,
  FREE_DELIVERY_MIN,
  REGIONS,
} from "@/lib/delivery";
import { getDistrictsForRegion } from "@/lib/data/ghana-districts";

const money = (n: number) =>
  `GH₵ ${n.toLocaleString("en-GH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const REGION_KEY = "sf_region";
const DISTRICT_KEY = "sf_district";

type User = {
  name: string;
  email: string;
};

type ProductDeliveryDistrict = {
  region: string;
  districts: string[];
};

type CheckoutProduct = {
  id: number;
  name: string;
  description: string;
  category: string;
  price: number;
  oldPrice?: number;
  rating: number;
  reviews: number;
  stock: number;
  emoji: string;
  deliveryRegions?: string[];
  deliveryDistricts?: ProductDeliveryDistrict[];
  images: {
    url: string;
    alt: string;
    position: number;
  }[];
};

function subscribeToRegion(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener("sf-region-change", callback);

  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("sf-region-change", callback);
  };
}

function getSavedRegion() {
  try {
    const saved = localStorage.getItem(REGION_KEY);

    if (saved && REGIONS.some((r) => r.name === saved)) {
      return saved;
    }
  } catch {
    // Storage unavailable.
  }

  return DEFAULT_REGION;
}

function getSavedDistrict() {
  try {
    const savedRegion = getSavedRegion();
    const availableDistricts = getDistrictsForRegion(savedRegion);
    const savedDistrict = localStorage.getItem(DISTRICT_KEY);

    if (
      savedDistrict &&
      availableDistricts.includes(savedDistrict)
    ) {
      return savedDistrict;
    }

    return availableDistricts[0] ?? "";
  } catch {
    return "";
  }
}

export default function CheckoutPage() {
  const router = useRouter();
  const { lines, ready } = useCart();

  const [user, setUser] = useState<User | null>(null);

  const region = useSyncExternalStore(
    subscribeToRegion,
    getSavedRegion,
    () => DEFAULT_REGION
  );

  const district = useSyncExternalStore(
    subscribeToRegion,
    getSavedDistrict,
    () => ""
  );

  const availableDistricts = getDistrictsForRegion(region);

  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const [products, setProducts] = useState<
    Record<number, CheckoutProduct>
  >({});

  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState("");
  const [loadedKey, setLoadedKey] = useState("");
  const [retryCount, setRetryCount] = useState(0);

  const idsKey = lines
    .map((line) => line.id)
    .sort((a, b) => a - b)
    .join(",");

  useEffect(() => {
    let cancelled = false;

    async function loadUser() {
      try {
        const response = await fetch("/api/auth/me", {
          cache: "no-store",
        });

        const data = await response.json();

        if (cancelled) return;

        if (!data.user) {
          router.replace("/login?next=/checkout");
        } else {
          setUser(data.user);
        }
      } catch {
        if (!cancelled) {
          router.replace("/login?next=/checkout");
        }
      }
    }

    loadUser();

    return () => {
      cancelled = true;
    };
  }, [router]);

  useEffect(() => {
    let cancelled = false;

    async function loadProducts() {
      if (!idsKey) {
        setProducts({});
        setProductsError("");
        setProductsLoading(false);
        setLoadedKey("");
        return;
      }

      setProductsLoading(true);
      setProductsError("");

      try {
        const response = await fetch(
          `/api/products?ids=${encodeURIComponent(idsKey)}`,
          { cache: "no-store" }
        );

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(
            data.error || "Unable to load checkout products."
          );
        }

        const productMap: Record<number, CheckoutProduct> = {};

        for (const product of data.products as CheckoutProduct[]) {
          productMap[product.id] = product;
        }

        if (!cancelled) {
          setProducts(productMap);
          setLoadedKey(idsKey);
        }
      } catch (err) {
        if (!cancelled) {
          setProductsError(
            err instanceof Error
              ? err.message
              : "Unable to load your products."
          );
        }
      } finally {
        if (!cancelled) {
          setProductsLoading(false);
        }
      }
    }

    loadProducts();

    return () => {
      cancelled = true;
    };
  }, [idsKey, retryCount]);

  function changeRegion(value: string) {
    const newDistricts = getDistrictsForRegion(value);
    const nextDistrict = newDistricts[0] ?? "";

    try {
      localStorage.setItem(REGION_KEY, value);

      if (nextDistrict) {
        localStorage.setItem(DISTRICT_KEY, nextDistrict);
      } else {
        localStorage.removeItem(DISTRICT_KEY);
      }

      window.dispatchEvent(new Event("sf-region-change"));
    } catch {
      // Ignore storage errors.
    }

    setError("");
  }

  function changeDistrict(value: string) {
    try {
      localStorage.setItem(DISTRICT_KEY, value);
      window.dispatchEvent(new Event("sf-region-change"));
    } catch {
      // Ignore storage errors.
    }

    setError("");
  }

  const items = lines.flatMap((line) => {
    const product = products[line.id];

    return product ? [{ product, qty: line.qty }] : [];
  });

  const missingProducts = lines.filter(
    (line) => !products[line.id]
  );

  const stockIssues = items.filter(
    (item) =>
      item.product.stock <= 0 ||
      item.qty > item.product.stock
  );

  // Check whether each product can be delivered to the selected region.
  const regionIssues = items.filter(({ product }) => {
    const productRegions = product.deliveryRegions ?? [];

    // Empty region configuration preserves legacy nationwide delivery.
    return (
      productRegions.length > 0 &&
      !productRegions.includes(region)
    );
  });

  // Check district-level delivery coverage.
  // Empty district configuration preserves legacy region-wide delivery.
  const districtIssues = items.filter(({ product }) => {
    const configuredDistricts = product.deliveryDistricts ?? [];

    if (configuredDistricts.length === 0) {
      return false;
    }

    const regionCoverage = configuredDistricts.find(
      (coverage) => coverage.region === region
    );

    return (
      !regionCoverage ||
      !regionCoverage.districts.includes(district)
    );
  });

  const itemsTotal = items.reduce(
    (sum, item) => sum + item.product.price * item.qty,
    0
  );

  const current =
    REGIONS.find((r) => r.name === region) ?? REGIONS[0];

  const fee =
    itemsTotal >= FREE_DELIVERY_MIN ? 0 : current.fee;

  const total = itemsTotal + fee;

  async function placeOrder() {
    if (submitting) return;

    setError("");

    if (productsLoading || loadedKey !== idsKey) {
      setError("Please wait while your products are loading.");
      return;
    }

    if (productsError) {
      setError("Please reload your products before continuing.");
      return;
    }

    if (missingProducts.length > 0) {
      setError(
        "Some products are unavailable. Please return to your cart and update it."
      );
      return;
    }

    if (stockIssues.length > 0) {
      setError(
        "Some products have insufficient stock. Please adjust their quantities in your cart."
      );
      return;
    }

    if (availableDistricts.length === 0 || !district) {
      setError("Please select a valid delivery district.");
      return;
    }

    if (regionIssues.length > 0) {
      setError(
        "Some products cannot be delivered to your selected region. Please change your delivery location or update your cart."
      );
      return;
    }

    if (districtIssues.length > 0) {
      setError(
        "Some products cannot be delivered to your selected district. Please change your district or update your cart."
      );
      return;
    }

    if (phone.trim().length < 7) {
      setError("Please enter a valid phone number.");
      return;
    }

    if (address.trim().length < 5) {
      setError("Please enter your complete delivery address.");
      return;
    }

    setSubmitting(true);

    try {
      const response = await fetch("/api/payments", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          items: lines,
          region,
          district,
          phone: phone.trim(),
          address: address.trim(),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || data.message ||
            "Unable to initialize your payment."
        );
      }

      if (!data.authorizationUrl) {
        throw new Error("Paystack did not return a checkout link.");
      }

      window.location.assign(data.authorizationUrl);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again."
      );

      setSubmitting(false);
    }
  }

  if (!user || !ready) {
    return (
      <main className="mx-auto w-full max-w-6xl flex-1 p-3 sm:p-4">
        <div className="rounded-xl bg-white p-5 shadow-sm">
          <p className="text-sm text-gray-600">
            Checking your account...
          </p>
        </div>
      </main>
    );
  }

  if (lines.length === 0) {
    return (
      <main className="mx-auto w-full max-w-6xl flex-1 p-3 sm:p-4">
        <div className="rounded-xl bg-white p-6 text-center shadow-sm sm:p-10">
          <h1 className="text-xl font-bold sm:text-2xl">
            Nothing to check out
          </h1>

          <p className="mt-2 text-sm text-gray-600 sm:text-base">
            Your cart is empty.
          </p>

          <Link
            href="/"
            className="mt-6 inline-block rounded-lg bg-green-700 px-6 py-3 text-sm font-semibold text-white transition hover:bg-green-800 focus:outline-none focus:ring-2 focus:ring-green-600 focus:ring-offset-2"
          >
            Start shopping
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 space-y-4 p-3 sm:space-y-5 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold sm:text-3xl">
            Checkout
          </h1>

          <p className="mt-1 text-sm text-gray-600">
            Review your order and delivery details.
          </p>
        </div>

        <Link
          href="/cart"
          className="text-sm font-medium text-green-700 underline hover:text-green-800"
        >
          Back to cart
        </Link>
      </div>

      <div className="grid min-w-0 grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-6">
        <div className="min-w-0 space-y-4">
          <section className="min-w-0 rounded-xl bg-white p-4 shadow-sm sm:p-5">
            <h2 className="text-base font-bold sm:text-lg">
              1. Customer
            </h2>

            <p className="mt-3 break-words text-sm font-medium">
              {user.name}
            </p>

            <p className="break-all text-sm text-gray-600">
              {user.email}
            </p>
          </section>

          <section className="min-w-0 rounded-xl bg-white p-4 shadow-sm sm:p-5">
            <h2 className="text-base font-bold sm:text-lg">
              2. Delivery
            </h2>

            <label className="mt-4 block text-sm">
              <span className="mb-1.5 block font-medium">
                Region
              </span>

              <select
                value={region}
                onChange={(e) => changeRegion(e.target.value)}
                className="w-full min-w-0 rounded-lg border border-gray-300 bg-white px-3 py-3 text-sm outline-none transition focus:border-green-600 focus:ring-2 focus:ring-green-100"
              >
                {REGIONS.map((r) => (
                  <option key={r.name} value={r.name}>
                    {r.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="mt-4 block text-sm">
              <span className="mb-1.5 block font-medium">
                District / Municipal / Metropolitan Assembly
              </span>

              <select
                value={district}
                onChange={(e) => changeDistrict(e.target.value)}
                disabled={availableDistricts.length === 0}
                className="w-full min-w-0 rounded-lg border border-gray-300 bg-white px-3 py-3 text-sm outline-none transition focus:border-green-600 focus:ring-2 focus:ring-green-100 disabled:cursor-not-allowed disabled:bg-gray-100"
              >
                {availableDistricts.length === 0 ? (
                  <option value="">
                    No districts available
                  </option>
                ) : (
                  availableDistricts.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))
                )}
              </select>
            </label>

            <label className="mt-4 block text-sm">
              <span className="mb-1.5 block font-medium">
                Phone number
              </span>

              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Enter your phone number"
                maxLength={20}
                autoComplete="tel"
                className="w-full min-w-0 rounded-lg border border-gray-300 px-3 py-3 text-sm outline-none transition focus:border-green-600 focus:ring-2 focus:ring-green-100"
              />
            </label>

            <label className="mt-4 block text-sm">
              <span className="mb-1.5 block font-medium">
                Delivery address
              </span>

              <textarea
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Enter your town, area, street and delivery directions"
                maxLength={300}
                rows={4}
                autoComplete="street-address"
                className="w-full min-w-0 resize-y rounded-lg border border-gray-300 px-3 py-3 text-sm outline-none transition focus:border-green-600 focus:ring-2 focus:ring-green-100"
              />
            </label>

            <p className="mt-3 text-xs leading-5 text-gray-600 sm:text-sm">
              Estimated delivery: {current.days}
            </p>

            {regionIssues.length > 0 && (
              <div className="mt-3 rounded-lg bg-amber-50 p-3">
                <p className="text-sm font-semibold text-amber-800">
                  Some products are not available in {region}.
                </p>

                <ul className="mt-1 list-disc pl-5 text-xs leading-5 text-amber-800">
                  {regionIssues.map(({ product }) => (
                    <li key={product.id}>{product.name}</li>
                  ))}
                </ul>
              </div>
            )}

            {districtIssues.length > 0 && (
              <div className="mt-3 rounded-lg bg-amber-50 p-3">
                <p className="text-sm font-semibold text-amber-800">
                  Some products cannot be delivered to {district}.
                </p>

                <ul className="mt-1 list-disc pl-5 text-xs leading-5 text-amber-800">
                  {districtIssues.map(({ product }) => (
                    <li key={product.id}>{product.name}</li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          <section className="min-w-0 rounded-xl bg-white p-4 shadow-sm sm:p-5">
            <h2 className="text-base font-bold sm:text-lg">
              3. Payment
            </h2>

            <p className="mt-2 text-sm leading-6 text-gray-700">
              You will be redirected to Paystack to complete
              your payment securely.
            </p>

            <p className="mt-2 text-xs leading-5 text-gray-500">
              Your order will remain pending until payment
              has been verified by our server.
            </p>
          </section>
        </div>

        <aside className="h-fit min-w-0 rounded-xl bg-white shadow-sm lg:sticky lg:top-4">
          <h2 className="border-b px-4 py-4 text-xs font-bold tracking-wide text-gray-700 sm:px-5">
            ORDER SUMMARY
          </h2>

          {productsLoading && (
            <p className="px-4 py-5 text-sm text-gray-600 sm:px-5">
              Loading your products...
            </p>
          )}

          {productsError && (
            <div className="px-4 py-5 sm:px-5">
              <p className="text-sm leading-5 text-red-600">
                {productsError}
              </p>

              <button
                type="button"
                onClick={() => setRetryCount((count) => count + 1)}
                className="mt-3 rounded text-sm font-semibold text-green-700 underline focus:outline-none focus:ring-2 focus:ring-green-600"
              >
                Try again
              </button>
            </div>
          )}

          {!productsLoading && !productsError && (
            <>
              <ul className="divide-y px-4 text-sm sm:px-5">
                {items.map(({ product, qty }) => {
                  const hasDiscount =
                    typeof product.oldPrice === "number" &&
                    product.oldPrice > product.price;

                  const discount = hasDiscount
                    ? Math.round(
                        ((product.oldPrice! - product.price) /
                          product.oldPrice!) *
                          100
                      )
                    : 0;

                  return (
                    <li key={product.id} className="min-w-0 py-3">
                      <div className="flex min-w-0 items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <p className="break-words font-medium">
                            {product.name}
                            <span className="whitespace-nowrap text-gray-500">
                              {" "}× {qty}
                            </span>
                          </p>
                        </div>

                        <span className="shrink-0 text-right font-medium tabular-nums">
                          {money(product.price * qty)}
                        </span>
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                        <span className="text-gray-600">
                          {money(product.price)} each
                        </span>

                        {hasDiscount && (
                          <>
                            <span className="text-gray-400 line-through">
                              {money(product.oldPrice!)}
                            </span>

                            <span className="font-semibold text-green-700">
                              {discount}% off
                            </span>
                          </>
                        )}
                      </div>

                      {product.stock <= 0 && (
                        <p className="mt-1 text-xs text-red-600">
                          Out of stock
                        </p>
                      )}

                      {product.stock > 0 &&
                        qty > product.stock && (
                          <p className="mt-1 text-xs text-red-600">
                            Only {product.stock} available
                          </p>
                        )}
                    </li>
                  );
                })}
              </ul>

              {missingProducts.length > 0 && (
                <div className="border-t px-4 py-3 sm:px-5">
                  <p className="text-sm font-medium text-red-600">
                    Some cart products are unavailable.
                  </p>

                  <p className="mt-1 text-xs leading-5 text-gray-600">
                    Please return to your cart to remove or update them.
                  </p>
                </div>
              )}

              <dl className="space-y-3 border-t px-4 py-4 text-sm sm:px-5">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-gray-600">Items total</dt>
                  <dd className="shrink-0 font-medium tabular-nums">
                    {money(itemsTotal)}
                  </dd>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <dt className="min-w-0 text-gray-600">
                    Delivery ({current.name})
                  </dt>
                  <dd className="shrink-0 font-medium tabular-nums">
                    {fee === 0 ? "Free" : money(fee)}
                  </dd>
                </div>

                <div className="flex items-center justify-between gap-3 border-t pt-3 text-base font-bold">
                  <dt>Total</dt>
                  <dd className="shrink-0 tabular-nums">
                    {money(total)}
                  </dd>
                </div>
              </dl>
            </>
          )}

          <div className="border-t p-4 sm:p-5">
            {error && (
              <p
                role="alert"
                className="mb-3 break-words rounded-lg bg-red-50 p-3 text-sm leading-5 text-red-700"
              >
                {error}
              </p>
            )}

            <button
              type="button"
              onClick={placeOrder}
              disabled={
                submitting ||
                productsLoading ||
                !!productsError ||
                loadedKey !== idsKey ||
                missingProducts.length > 0 ||
                stockIssues.length > 0 ||
                regionIssues.length > 0 ||
                districtIssues.length > 0 ||
                !district
              }
              className="w-full rounded-lg bg-green-700 px-4 py-3 text-sm font-semibold text-white transition hover:bg-green-800 focus:outline-none focus:ring-2 focus:ring-green-600 focus:ring-offset-2 disabled:cursor-not-allowed disabled:bg-gray-400 sm:text-base"
            >
              {submitting
                ? "Preparing payment..."
                : productsLoading
                  ? "Loading products..."
                  : "Place order and pay"}
            </button>

            <p className="mt-3 text-center text-xs leading-5 text-gray-500">
              Prices, stock and delivery availability are checked
              again by our server.
            </p>

            <Link
              href="/cart"
              className="mt-3 block rounded text-center text-sm font-medium text-green-700 underline hover:text-green-800"
            >
              Back to cart
            </Link>
          </div>
        </aside>
      </div>
    </main>
  );
}
