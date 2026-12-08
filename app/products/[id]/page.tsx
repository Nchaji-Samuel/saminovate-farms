
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";

import {
  allProducts,
  categories,
  type Product as StoreProduct,
} from "@/lib/products";

import {
  getProductDetails,

  ratingBreakdown,
} from "@/lib/productDetails";

import { SITE } from "@/lib/site";
import { connectDB } from "@/lib/db";
import { Product as ProductModel } from "@/lib/models/Product";

import AddToCartButton from "@/components/AddToCartButton";
import DeliveryPanel from "@/components/DeliveryPanel";
import ProductGallery from "@/components/ProductGallery";
import ProductRow from "@/components/ProductRow";
import RecentlyViewed from "@/components/RecentlyViewed";
import RecordView from "@/components/RecordView";
import ShareButtons from "@/components/ShareButtons";

export function generateStaticParams() {
  return allProducts.map((product) => ({
    id: String(product.id),
  }));
}

const money = (amount: number) =>
  `GH\u20B5 ${amount.toLocaleString("en-GH")}`;

function Stars({ value }: { value: number }) {
  const full = Math.max(0, Math.min(5, Math.round(value)));

  return (
    <span
      aria-label={`${value} out of 5 stars`}
      className="text-amber-500"
    >
      {"\u2605".repeat(full)}
      <span className="text-gray-300">
        {"\u2605".repeat(5 - full)}
      </span>
    </span>
  );
}

type ProductPageProps = {
  params: Promise<{ id: string }>;
};

async function ProductPageContent({
  params,
}: ProductPageProps) {
  await connection();

  const { id } = await params;
  const productId = Number(id);

  if (!Number.isInteger(productId) || productId < 1) {
    notFound();
  }

  await connectDB();

  // Retrieve the product from MongoDB.
  // lean() returns a plain object instead of a Mongoose document.
  const databaseProduct = await ProductModel.findOne({
    id: productId,
  }).lean();

  // Show a helpful page when an existing product is inactive or archived.
  if (
    databaseProduct &&
    databaseProduct.status !== "active"
  ) {
    return (
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center px-4 py-20 text-center">
        <div
          aria-hidden="true"
          className="mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-gray-100 text-4xl"
        >
          📦
        </div>

        <h1 className="text-2xl font-bold text-gray-900 sm:text-3xl">
          Product unavailable
        </h1>

        <p className="mt-3 max-w-lg text-gray-600">
          Sorry, this product is no longer available in our store.
          You can browse our shop to find other available products.
        </p>

        <Link
          href="/products"
          className="mt-7 inline-flex rounded-lg bg-green-700 px-6 py-3 font-semibold text-white transition hover:bg-green-800"
        >
          Browse available products
        </Link>
      </main>
    );
  }

  // Start with the existing static product catalogue.
  let product: StoreProduct | undefined = allProducts.find(
    (item) => item.id === productId
  );

  // Database product information takes priority.
  if (databaseProduct) {
    product = {
      id: databaseProduct.id,
      name: databaseProduct.name,
      price: databaseProduct.price,

      ...(databaseProduct.oldPrice != null
        ? { oldPrice: databaseProduct.oldPrice }
        : {}),

      ...(databaseProduct.rating !== undefined
        ? { rating: databaseProduct.rating }
        : {}),

      ...(databaseProduct.reviews !== undefined
        ? { reviews: databaseProduct.reviews }
        : {}),

      stock: databaseProduct.stock,
      category: databaseProduct.category,
      emoji: databaseProduct.emoji || "\u{1F4E6}",
    };
  }

  if (!product) {
    notFound();
  }

  const details = getProductDetails(product);

  const category = categories.find(
    (item) => item.slug === product.category
  );

  // Load product images from MongoDB when available.
  const databaseImages =
    databaseProduct?.images
      ?.slice()
      .sort((a, b) => a.position - b.position)
      .map((image) => image.url) ?? [];

  // Use admin-managed product images; ProductGallery displays the emoji fallback when none exist.
  const galleryImages = databaseImages;

  // Load specifications supplied through the admin dashboard.
  const databaseSpecifications =
    databaseProduct?.specifications?.map((specification) => [
      specification.name,
      specification.value,
    ] as [string, string]) ?? [];

  const productDetails = databaseProduct?.description?.trim()
    ? {
        ...details,
        description: databaseProduct.description,
        specs:
          databaseSpecifications.length > 0
            ? databaseSpecifications
            : details.specs,
      }
    : {
        ...details,
        specs:
          databaseSpecifications.length > 0
            ? databaseSpecifications
            : details.specs,
      };

  // Exclude inactive and archived database products from related products.
  const unavailableRelatedProducts = await ProductModel.find({
    status: { $ne: "active" },
  })
    .select("id")
    .lean();

  const unavailableProductIds = new Set<number>(
    unavailableRelatedProducts.map((item) => item.id)
  );

  const availableStaticProducts = allProducts.filter(
    (item) => !unavailableProductIds.has(item.id)
  );

  const sameCategory = availableStaticProducts.filter(
    (item) =>
      item.category === product.category &&
      item.id !== product.id
  );

  const otherProducts = availableStaticProducts.filter(
    (item) =>
      item.category !== product.category &&
      item.id !== product.id
  );

  const related = [
    ...sameCategory,
    ...otherProducts,
  ].slice(0, 8);

  // Calculate discounts and savings.
  const hasDiscount =
    product.oldPrice !== undefined &&
    product.oldPrice > product.price;

  const discount = hasDiscount
    ? Math.round(
        ((product.oldPrice! - product.price) /
          product.oldPrice!) *
          100
      )
    : 0;

  const savings = hasDiscount
    ? product.oldPrice! - product.price
    : 0;

  const lowStock =
    product.stock !== undefined &&
    product.stock > 0 &&
    product.stock <= 3;

  const breakdown =
    product.rating !== undefined && product.reviews
      ? ratingBreakdown(
          product.rating,
          product.reviews
        )
      : null;

  return (
    <main className="mx-auto w-full max-w-7xl flex-1 space-y-4 px-3 py-4 sm:p-4">
      <RecordView id={product.id} />

      {/* Breadcrumb navigation */}
      <nav
        aria-label="Breadcrumb"
        className="break-words text-sm text-gray-600"
      >
        <Link href="/" className="hover:underline">
          Home
        </Link>

        {category && (
          <>
            {" > "}

            <Link
              href={`/category/${category.slug}`}
              className="hover:underline"
            >
              {category.name}
            </Link>
          </>
        )}

        {" > "}

        <span className="text-gray-900">
          {product.name}
        </span>
      </nav>

      <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-4">

          {/* Main product information */}
          <section className="grid min-w-0 gap-6 rounded-xl bg-white p-3 shadow-sm sm:p-6 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
            <div className="min-w-0 space-y-4">
              <ProductGallery
                name={product.name}
                emoji={product.emoji}
                images={galleryImages}
              />

              <ShareButtons title={product.name} />
            </div>

            <div className="min-w-0">
              {!productDetails.returnable && (
                <span className="rounded bg-green-600 px-3 py-1 text-xs font-semibold text-white">
                  Order Now
                </span>
              )}

              <h1 className="mt-2 break-words text-2xl font-bold sm:text-3xl">
                {product.name}
              </h1>

              <p className="mt-2 break-words text-sm">
                Brand:{" "}
                <span className="text-green-700">
                  {productDetails.brand}
                </span>

                {" | "}

                <Link
                  href={`/category/${product.category}`}
                  className="text-green-700 underline"
                >
                  Similar products
                </Link>
              </p>

              <hr className="my-4" />

              {/* Product pricing */}
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-3xl font-bold">
                  {money(product.price)}
                </span>

                {hasDiscount && (
                  <>
                    <span className="text-gray-400 line-through">
                      {money(product.oldPrice!)}
                    </span>

                    <span className="rounded bg-orange-100 px-2 py-0.5 text-sm font-semibold text-orange-700">
                      {discount}% OFF
                    </span>
                  </>
                )}
              </div>

              {hasDiscount && (
                <p className="mt-2 text-sm font-semibold text-green-700">
                  You save {money(savings)}
                </p>
              )}

              {/* Stock availability */}
              <p className="mt-2 text-sm">
                {product.stock === 0 ? (
                  <span className="font-medium text-red-700">
                    Currently out of stock
                  </span>
                ) : lowStock ? (
                  <span className="font-medium text-red-700">
                    Only {product.stock} left
                  </span>
                ) : (
                  <span className="text-gray-700">
                    In stock
                  </span>
                )}
              </p>

              <p className="mt-2 text-sm text-gray-700">
                Need advice or help placing an order? Contact us at{" "}
                <Link
                  href="/contact"
                  className="text-green-700 underline"
                >
                  {SITE.phone}
                </Link>
              </p>

              {product.rating !== undefined &&
                product.rating > 0 && (
                  <p className="mt-2 text-sm">
                    <Stars value={product.rating} />{" "}
                    <a
                      href="#feedback"
                      className="text-green-700"
                    >
                      ({product.reviews ?? 0} ratings)
                    </a>
                  </p>
                )}

              <AddToCartButton id={product.id} />

              <p className="mt-6 text-sm">
                <Link
                  href="/contact"
                  className="text-green-700 underline"
                >
                  Report incorrect product information
                </Link>
              </p>
            </div>
          </section>

          {/* Product description */}
          <section
            id="details"
            className="scroll-mt-32 rounded-xl bg-white shadow-sm"
          >
            <h2 className="border-b px-5 py-4 text-xl font-bold">
              Product details
            </h2>

            <p className="whitespace-pre-line break-words p-5 text-gray-700">
              {productDetails.description}
            </p>
          </section>

          {/* Product specifications */}
          <section
            id="specs"
            className="scroll-mt-32 rounded-xl bg-white shadow-sm"
          >
            <h2 className="border-b px-5 py-4 text-xl font-bold">
              Specifications
            </h2>

            <div className="grid min-w-0 gap-4 p-5 md:grid-cols-2">
              <div className="min-w-0 rounded border border-gray-300">
                <h3 className="border-b bg-gray-50 px-4 py-3 text-xs font-bold tracking-wide">
                  KEY FEATURES
                </h3>

                <ul className="list-disc space-y-1 break-words p-4 pl-8 text-sm">
                  {productDetails.keyFeatures.map(
                    (feature) => (
                      <li key={feature}>{feature}</li>
                    )
                  )}
                </ul>
              </div>

              <div className="min-w-0 rounded border border-gray-300">
                <h3 className="border-b bg-gray-50 px-4 py-3 text-xs font-bold tracking-wide">
                  WHAT&apos;S IN THE BOX
                </h3>

                <ul className="list-disc space-y-1 break-words p-4 pl-8 text-sm">
                  {productDetails.inBox.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>

              <div className="min-w-0 rounded border border-gray-300">
                <h3 className="border-b bg-gray-50 px-4 py-3 text-xs font-bold tracking-wide">
                  SPECIFICATIONS
                </h3>

                <dl className="space-y-1 break-words p-4 text-sm">
                  {productDetails.specs.map(
                    ([label, value]) => (
                      <div key={label}>
                        <dt className="inline font-semibold">
                          {label}:{" "}
                        </dt>

                        <dd className="inline">
                          {value}
                        </dd>
                      </div>
                    )
                  )}
                </dl>
              </div>
            </div>

            {!databaseProduct && (
              <p className="mx-5 mb-5 rounded bg-amber-50 p-3 text-xs text-amber-800">
                Demo product information. Replace it with the real details for each product.
              </p>
            )}
          </section>

          {/* Customer feedback */}
          <section
            id="feedback"
            className="scroll-mt-32 rounded-xl bg-white shadow-sm"
          >
            <h2 className="border-b px-5 py-4 text-xl font-bold">
              Customer feedback
            </h2>

            {breakdown && product.rating !== undefined ? (
              <div className="grid min-w-0 gap-6 p-5 sm:grid-cols-[220px_minmax(0,1fr)]">
                <div>
                  <p className="text-4xl font-bold">
                    {product.rating}
                    <span className="text-lg text-gray-500">
                      /5
                    </span>
                  </p>

                  <Stars value={product.rating} />

                  <p className="mt-1 text-sm text-gray-600">
                    {product.reviews} ratings
                  </p>

                  <ul className="mt-4 space-y-2 text-sm">
                    {breakdown.map(
                      ({ star, count }) => (
                        <li
                          key={star}
                          className="flex items-center gap-2"
                        >
                          <span className="w-8 shrink-0">
                            {star} {"\u2605"}
                          </span>

                          <span className="h-2 min-w-0 flex-1 overflow-hidden rounded bg-gray-200">
                            <span
                              className="block h-full bg-amber-400"
                              style={{
                                width: `${
                                  (count /
                                    (product.reviews ?? 1)) *
                                  100
                                }%`,
                              }}
                            />
                          </span>

                          <span className="w-10 shrink-0 text-right text-gray-600">
                            ({count})
                          </span>
                        </li>
                      )
                    )}
                  </ul>
                </div>

                <div className="min-w-0 rounded-lg bg-gray-50 p-5 text-sm text-gray-700">
                  <p className="font-semibold">
                    No written reviews yet
                  </p>

                  <p className="mt-1">
                    Written reviews will appear here, and only customers who bought this product will be able to leave one. Ratings above are demo data.
                  </p>
                </div>
              </div>
            ) : (
              <p className="p-5 text-sm text-gray-700">
                This product has no ratings yet.
              </p>
            )}
          </section>

          {/* Related products */}
          {related.length > 0 && (
            <ProductRow
              title="Customers who viewed this also viewed"
              href={`/category/${product.category}`}
              products={related}
            />
          )}

          <RecentlyViewed />
        </div>

        {/* Right-hand information panel */}
        <aside className="min-w-0 space-y-4">
          <DeliveryPanel
            returnable={productDetails.returnable}
          />

          <section className="rounded-xl bg-white shadow-sm">
            <h2 className="border-b px-4 py-3 text-xs font-bold tracking-wide text-gray-700">
              SELLER INFORMATION
            </h2>

            <p className="break-words p-4 text-sm font-semibold">
              {SITE.name}
            </p>
          </section>

          <div className="space-y-4 lg:sticky lg:top-28">
            <nav
              aria-label="On this page"
              className="overflow-hidden rounded-xl bg-white text-sm shadow-sm"
            >
              {[
                ["Product details", "#details"],
                ["Specifications", "#specs"],
                ["Customer feedback", "#feedback"],
              ].map(([label, href]) => (
                <a
                  key={href}
                  href={href}
                  className="block border-b px-4 py-3 last:border-b-0 hover:bg-gray-50"
                >
                  {label}
                </a>
              ))}
            </nav>

            {/* Quick purchase panel */}
            <section className="rounded-xl bg-white p-4 shadow-sm">
              <div className="flex min-w-0 gap-3">
                <span
                  aria-hidden="true"
                  className="flex h-16 w-16 shrink-0 items-center justify-center rounded bg-gray-100 text-3xl"
                >
                  {product.emoji}
                </span>

                <div className="min-w-0">
                  <p className="line-clamp-2 break-words text-sm">
                    {product.name}
                  </p>

                  <p className="font-bold">
                    {money(product.price)}
                  </p>

                  {hasDiscount && (
                    <p className="text-xs text-gray-400 line-through">
                      {money(product.oldPrice!)}
                    </p>
                  )}
                </div>
              </div>

              <AddToCartButton id={product.id} />

              <p className="mt-4 text-center text-sm text-gray-600">
                Questions about this product?{" "}
                <Link
                  href="/contact"
                  className="text-green-700 underline"
                >
                  Contact us
                </Link>
              </p>
            </section>
          </div>
        </aside>
      </div>
    </main>
  );
}

// Suspense boundary handles the dynamic connection() call above.
export default function ProductPage({
  params,
}: ProductPageProps) {
  return (
    <Suspense
      fallback={
        <main className="mx-auto w-full max-w-7xl p-4 sm:p-6">
          <p className="text-gray-600">
            Loading product details...
          </p>
        </main>
      }
    >
      <ProductPageContent params={params} />
    </Suspense>
  );
}
