import { Suspense } from "react";
import { connection } from "next/server";

import HeroCarousel from "@/components/HeroCarousel";
import PromoTiles from "@/components/PromoTiles";
import ProductRow from "@/components/ProductRow";
import FlashCountdown from "@/components/FlashCountdown";
import CategoryGrid from "@/components/CategoryGrid";
import RecentlyViewed from "@/components/RecentlyViewed";
import ServicesStrip from "@/components/ServicesStrip";

import {
  flashSales,
  topSelling,
  accessories,
  trendingFashion,
  featuredShoes,
  type Product as StoreProduct,
} from "@/lib/products";

import { connectDB } from "@/lib/db";
import { Product as ProductModel } from "@/lib/models/Product";
import { HomepageSettings } from "@/lib/models/HomepageSettings";

async function HomeContent() {
  await connection();
  await connectDB();

  const [databaseProducts, homepageSettings] = await Promise.all([
    ProductModel.find({ status: "active" })
      .sort({ createdAt: -1 })
      .lean(),

    HomepageSettings.findById("homepage").lean(),
  ]);

  const promoImages = (homepageSettings?.promoTiles ?? []).map(
    (image) => ({
      key: image.key,
      imageUrl: image.imageUrl,
      alt: image.alt ?? "",
    })
  );

  const heroImages = (homepageSettings?.heroSlides ?? []).map(
    (image) => ({
      key: image.key,
      imageUrl: image.imageUrl,
      alt: image.alt ?? "",
    })
  );

  const farmProducts: StoreProduct[] = databaseProducts
    .filter((product) => product.category === "farm-groceries")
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

  const allDatabaseProducts: StoreProduct[] = databaseProducts.map(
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

  const databaseProductById = new Map(
    allDatabaseProducts.map((product) => [product.id, product])
  );

  // Merge saved database product details into the demo homepage lists.
  const mergeDatabaseProducts = (
    demoProducts: StoreProduct[]
  ): StoreProduct[] =>
    demoProducts.map(
      (demoProduct) =>
        databaseProductById.get(demoProduct.id) ?? demoProduct
    );

  const flashSalesProducts = mergeDatabaseProducts(flashSales);
  const topSellingProducts = mergeDatabaseProducts(topSelling);
  const accessoryProducts = mergeDatabaseProducts(accessories);
  const fashionProducts = mergeDatabaseProducts(trendingFashion);
  const shoeProducts = mergeDatabaseProducts(featuredShoes);

  return (
    <main className="mx-auto w-full max-w-7xl flex-1 space-y-8 p-4">
      <HeroCarousel images={heroImages} />

      <PromoTiles images={promoImages} />

      <ProductRow
        variant="red"
        title="Flash Sales"
        href="/deals"
        products={flashSalesProducts}
        extra={<FlashCountdown />}
      />

      <CategoryGrid />

      <ProductRow
        title="Top selling items"
        href="/category/appliances"
        products={topSellingProducts}
      />

      {farmProducts.length > 0 && (
        <ProductRow
          variant="dark"
          title="Farm Fresh & Groceries"
          subtitle="Fresh farm products and poultry"
          href="/category/farm-groceries"
          products={farmProducts}
        />
      )}

      <ProductRow
        variant="dark"
        title="Mobile Accessories"
        subtitle="Hot deals on phone gear"
        href="/category/phones-tablets"
        products={accessoryProducts}
      />

      <ProductRow
        variant="dark"
        title="Trending Fashion"
        href="/category/fashion"
        products={fashionProducts}
      />

      <ProductRow
        variant="dark"
        title="Featured picks"
        subtitle="Shoes for everyone"
        href="/category/fashion"
        products={shoeProducts}
      />

      <RecentlyViewed />

      <ServicesStrip />

      <section className="rounded-xl bg-white p-6">
        <h2 className="text-2xl font-bold">
          Farm Fresh and Everyday Shopping in Ghana
        </h2>

        <p className="mt-3 text-sm text-gray-700">
          Saminovate Farms brings farm produce, fashion, appliances and
          electronics together in one place. Browse freely without an
          account, add what you like to your cart, and sign in only
          when you are ready to check out.
        </p>
      </section>
    </main>
  );
}

export default function Home() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto w-full max-w-7xl flex-1 p-4">
          <p className="text-sm text-gray-600">
            Loading Saminovate Store...
          </p>
        </main>
      }
    >
      <HomeContent />
    </Suspense>
  );
}