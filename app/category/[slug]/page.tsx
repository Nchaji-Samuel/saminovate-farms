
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
import ProductGrid from "@/components/ProductGrid";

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

  const category = categories.find(
    (item) => item.slug === slug
  );

  if (!category) {
    notFound();
  }

  await connectDB();

  // Load active products belonging to this category.
  const databaseProducts = await ProductModel.find({
    status: "active",
    category: slug,
  })
    .sort({ createdAt: -1 })
    .lean();

  const databaseItems: StoreProduct[] = databaseProducts.map(
    (product) => ({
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
    })
  );

  // Start with demo products, then let database records replace
  // products with matching IDs.
  const mergedProducts = new Map<number, StoreProduct>();

  for (const product of allProducts.filter(
    (item) => item.category === slug
  )) {
    mergedProducts.set(product.id, product);
  }

  for (const product of databaseItems) {
    mergedProducts.set(product.id, product);
  }

  const items = Array.from(mergedProducts.values());

  return (
    <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 p-4">
      <nav aria-label="Breadcrumb" className="text-sm text-gray-600">
        <Link href="/" className="hover:underline">
          Home
        </Link>
        {" / "}
        <span className="text-gray-900">
          {category.name}
        </span>
      </nav>

      <section
        className={`flex items-center justify-between rounded-xl p-6 text-white ${category.color}`}
      >
        <div>
          <h1 className="text-3xl font-bold">
            {category.name}
          </h1>

          <p className="mt-1 text-sm">
            {items.length}{" "}
            {items.length === 1 ? "product" : "products"}
          </p>
        </div>

        <span aria-hidden="true" className="text-6xl">
          {category.emoji}
        </span>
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
