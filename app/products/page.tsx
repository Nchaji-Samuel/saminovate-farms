
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";

import {
  allProducts,
  categories,
  type Category as StoreCategory,
  type Product as StoreProduct,
} from "@/lib/products";

import ProductGrid from "@/components/ProductGrid";
import { connectDB } from "@/lib/db";
import { Product as ProductModel } from "@/lib/models/Product";
import { Category as CategoryModel } from "@/lib/models/Category";
import { ensureDefaultCategories } from "@/lib/categories";

export const metadata = {
  title: "All Products | Saminovate Farms",
  description:
    "Browse products available at Saminovate Farms. Discover electronics, fashion, appliances, farm products and more.",
};

async function getProducts(): Promise<StoreProduct[]> {
  let databaseProducts: StoreProduct[] = [];
  const databaseIds = new Set<number>();

  try {
    await connectDB();

    // Load every database record so archived and inactive
    // products cannot reappear through the demo catalogue.
    const records = await ProductModel.find({})
      .sort({ createdAt: -1 })
      .lean();

    for (const record of records) {
      databaseIds.add(Number(record.id));
    }

    // Only active database products appear on the storefront.
    databaseProducts = records
      .filter((product) => product.status === "active")
      .map((product) => ({
        id: Number(product.id),
        name: product.name,
        price: Number(product.price),
        category: product.category,
        emoji: product.emoji || "📦",
        rating: Number(product.rating ?? 0),
        reviews: Number(product.reviews ?? 0),
        stock: Number(product.stock ?? 0),

        ...(typeof product.oldPrice === "number"
          ? { oldPrice: product.oldPrice }
          : {}),

        images: (product.images ?? []).map((image) => ({
          url: image.url,
          ...(image.alt ? { alt: image.alt } : {}),
          source: image.source,
          ...(image.publicId
            ? { publicId: image.publicId }
            : {}),
          position: Number(image.position ?? 0),
        })),
      }));
  } catch (error) {
    console.error(
      "Could not load database products:",
      error
    );
  }

  // Demo products are used only when their IDs do not exist
  // in the database at all.
  return [
    ...databaseProducts,
    ...allProducts.filter(
      (product) => !databaseIds.has(product.id)
    ),
  ];
}

async function getStoreCategories(): Promise<StoreCategory[]> {
  try {
    await connectDB();
    await ensureDefaultCategories();

    const records = await CategoryModel.find({
      type: "product",
      isActive: true,
    })
      .sort({ sortOrder: 1, name: 1 })
      .lean();

    return records.map((category) => ({
      slug: category.slug,
      name: category.name,
      tagline: category.tagline ?? "",
      emoji: category.emoji || "📦",
      color: category.color || "bg-slate-700",
    }));
  } catch (error) {
    console.error(
      "Could not load database categories:",
      error
    );

    return categories;
  }
}
async function ProductsPageContent() {
  // Keep runtime database access inside Suspense.
  await connection();

  const [products, storeCategories] = await Promise.all([
    getProducts(),
    getStoreCategories(),
  ]);

  return (
    <main className="min-h-screen min-w-0 bg-gray-50">
      <div className="mx-auto w-full max-w-7xl px-3 py-5 sm:px-5 sm:py-7 lg:px-8">

        {/* Breadcrumb */}
        <nav
          aria-label="Breadcrumb"
          className="mb-4 text-xs text-gray-500 sm:text-sm"
        >
          <Link
            href="/"
            className="transition-colors hover:text-green-700"
          >
            Home
          </Link>

          <span className="mx-2">/</span>

          <span
            aria-current="page"
            className="font-medium text-gray-800"
          >
            All Products
          </span>
        </nav>

        {/* Page heading */}
        <section className="mb-5 rounded-xl bg-white p-4 shadow-sm sm:mb-7 sm:p-6">
          <h1 className="text-xl font-bold text-gray-900 sm:text-2xl lg:text-3xl">
            All Products
          </h1>

          <p className="mt-2 text-sm leading-6 text-gray-600 sm:text-base">
            Explore our collection and discover products
            across different categories.
          </p>

          <p className="mt-3 text-xs text-gray-500 sm:text-sm">
            {products.length.toLocaleString("en-GH")} products available
          </p>
        </section>

        {/* Categories */}
        <section
          aria-labelledby="product-categories-heading"
          className="mb-6"
        >
          <h2
            id="product-categories-heading"
            className="mb-3 text-base font-bold text-gray-900 sm:text-lg"
          >
            Shop by Category
          </h2>

          <div className="flex gap-2 overflow-x-auto pb-3">
            <Link
              href="/products"
              aria-current="page"
              className="shrink-0 rounded-full bg-green-700 px-4 py-2 text-xs font-semibold text-white sm:text-sm"
            >
              All Products
            </Link>

            {storeCategories.map((category) => (
              <Link
                key={category.slug}
                href={`/category/${category.slug}`}
                className="shrink-0 rounded-full border border-gray-200 bg-white px-4 py-2 text-xs font-medium text-gray-700 transition-colors hover:border-green-600 hover:text-green-700 sm:text-sm"
              >
                {category.name}
              </Link>
            ))}
          </div>
        </section>

        {/* Product listing */}
        <section
          aria-labelledby="all-products-heading"
          className="min-w-0"
        >
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2
              id="all-products-heading"
              className="text-base font-bold text-gray-900 sm:text-xl"
            >
              Browse All Products
            </h2>

            <span className="shrink-0 text-xs text-gray-500 sm:text-sm">
              {products.length} items
            </span>
          </div>

          <ProductGrid products={products} />
        </section>

      </div>
    </main>
  );
}

function ProductsLoading() {
  return (
    <main
      className="min-h-screen bg-gray-50 px-3 py-8 sm:px-5 lg:px-8"
      aria-label="Loading products"
    >
      <div className="mx-auto max-w-7xl">
        <div className="mb-5 h-8 w-48 animate-pulse rounded bg-gray-200" />
        <div className="mb-7 h-24 animate-pulse rounded-xl bg-gray-200" />
        <div className="mb-6 h-10 animate-pulse rounded bg-gray-200" />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }, (_, index) => (
            <div
              key={index}
              className="h-64 animate-pulse rounded-xl bg-gray-200"
            />
          ))}
        </div>
      </div>
    </main>
  );
}

export default function ProductsPage() {
  return (
    <Suspense fallback={<ProductsLoading />}>
      <ProductsPageContent />
    </Suspense>
  );
}
