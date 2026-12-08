
import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { notFound } from "next/navigation";

import {
  allProducts,
  categories,
  type Product as StoreProduct,
} from "@/lib/products";

import { connectDB } from "@/lib/db";
import { Product as ProductModel } from "@/lib/models/Product";
import { Category as CategoryModel } from "@/lib/models/Category";
import { ensureDefaultCategories } from "@/lib/categories";
import ProductGrid from "@/components/ProductGrid";
import SafeImage from "@/components/SafeImage";

export function generateStaticParams() {
  return categories.map((category) => ({
    slug: category.slug,
  }));
}

async function CategoryContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await connection();

  const { slug } = await params;

  await connectDB();
  await ensureDefaultCategories();

  // Only active product categories are publicly accessible.
  const category = await CategoryModel.findOne({
    slug,
    type: "product",
    isActive: true,
  }).lean();

  if (!category) {
    notFound();
  }

  // Load every product assigned to this category so archived
  // and inactive IDs cannot reappear as demo products.
  const records = await ProductModel.find({
    category: slug,
  })
    .sort({ createdAt: -1 })
    .lean();

  const databaseIds = new Set<number>(
    records.map((product) => Number(product.id))
  );

  // Only active database products should be displayed.
  const databaseItems: StoreProduct[] = records
    .filter((product) => product.status === "active")
    .map((product) => ({
      id: product.id,
      name: product.name,
      price: product.price,
      ...(product.oldPrice != null
        ? { oldPrice: product.oldPrice }
        : {}),
      ...(typeof product.rating === "number"
        ? { rating: product.rating }
        : {}),
      ...(typeof product.reviews === "number"
        ? { reviews: product.reviews }
        : {}),
      stock: product.stock,
      category: product.category,
      emoji: product.emoji || "📦",
      images: (product.images ?? []).map((image) => ({
        url: image.url,
        alt: image.alt ?? undefined,
        source: image.source,
        publicId: image.publicId ?? undefined,
        position: image.position,
      })),
    }));

  // Keep demo products only when their IDs do not exist in
  // the database. Database records replace matching demo items.
  const mergedProducts = new Map<number, StoreProduct>();

  for (const product of allProducts.filter(
    (item) =>
      item.category === slug &&
      !databaseIds.has(item.id)
  )) {
    mergedProducts.set(product.id, product);
  }

  for (const product of databaseItems) {
    mergedProducts.set(product.id, product);
  }

  const items = Array.from(mergedProducts.values());

  const storeCategory = {
    name: category.name,
    color: category.color || "bg-slate-700",
    emoji: category.emoji || "📦",
    imageUrl: category.imageUrl || "",
  };

  return (
    <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 p-4">
      <nav aria-label="Breadcrumb" className="text-sm text-gray-600">
        <Link href="/" className="hover:underline">
          Home
        </Link>
        {" / "}
        <span className="text-gray-900">
          {storeCategory.name}
        </span>
      </nav>

      <section
        className={`relative flex items-center justify-between overflow-hidden rounded-xl p-6 text-white ${storeCategory.color}`}
      >
        {storeCategory.imageUrl ? (
          <SafeImage
            src={storeCategory.imageUrl}
            alt=""
            sizes="(max-width: 640px) 100vw, 1200px"
            className="absolute inset-0"
            fallback={
              <span
                aria-hidden="true"
                className="absolute inset-0 flex items-center justify-center text-6xl"
              >
                {storeCategory.emoji}
              </span>
            }
          />
        ) : (
          <span
            aria-hidden="true"
            className="absolute inset-0 flex items-center justify-center text-6xl"
          >
            {storeCategory.emoji}
          </span>
        )}

        <div
          aria-hidden="true"
          className="absolute inset-0 bg-black/40"
        />

        <div className="relative z-10">
          <h1 className="text-3xl font-bold">
            {storeCategory.name}
          </h1>

          <p className="mt-1 text-sm">
            {items.length}{" "}
            {items.length === 1 ? "product" : "products"}
          </p>
        </div>
      </section>

      <ProductGrid products={items} />
    </main>
  );
}
export default function CategoryPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense
      fallback={
        <main className="mx-auto w-full max-w-7xl flex-1 p-4">
          <p className="text-gray-600">Loading...</p>
        </main>
      }
    >
      <CategoryContent params={params} />
    </Suspense>
  );
}
