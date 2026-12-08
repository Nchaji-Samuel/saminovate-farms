import { Suspense } from "react";
import { connection } from "next/server";

// Import the homepage display components.
import HeroCarousel from "@/components/HeroCarousel";
import PromoTiles from "@/components/PromoTiles";
import ProductRow from "@/components/ProductRow";
import FlashCountdown from "@/components/FlashCountdown";
import CategoryGrid from "@/components/CategoryGrid";
import RecentlyViewed from "@/components/RecentlyViewed";
import ServicesStrip from "@/components/ServicesStrip";

// Import the original demo products and product type.
import {
  flashSales,
  topSelling,
  accessories,
  trendingFashion,
  featuredShoes,
  type Product as StoreProduct,
  type Category,
} from "@/lib/products";

// Import database connection and models.
import { connectDB } from "@/lib/db";
import { Product as ProductModel } from "@/lib/models/Product";
import { HomepageSettings } from "@/lib/models/HomepageSettings";
import { Category as CategoryModel } from "@/lib/models/Category";
import { ensureDefaultCategories } from "@/lib/categories";

// Load the homepage content using current database information.
async function HomeContent() {
  // Ensure this page uses the current request context.
  await connection();

  // Load database content safely.
  // If MongoDB is unavailable, continue with the original demo content.
  const databaseResult = await (async () => {
    try {
      await connectDB();

      // Ensure the original categories exist without overwriting admin changes.
      await ensureDefaultCategories();

      // Fetch products, homepage settings and active homepage categories.
      return await Promise.all([
        ProductModel.find({})
          .sort({ createdAt: -1 })
          .lean(),

        HomepageSettings.findById("homepage").lean(),

        CategoryModel.find({
          type: { $in: ["product", "service"] },
          isActive: true,
          showOnHomepage: true,
        })
          .sort({ sortOrder: 1, name: 1 })
          .lean(),
      ]);
    } catch (error) {
      console.error(
        "Homepage database content unavailable:",
        error instanceof Error ? error.message : "Unknown database error"
      );

      return null;
    }
  })();

  // Use empty database results when the connection or queries fail.
  // Existing demo products will then remain available.
  const [allDatabaseRecords, homepageSettings, databaseCategories] =
    databaseResult ?? [[], null, []];

  // Only active database products are eligible for homepage display.
  const databaseProducts = allDatabaseRecords.filter(
    (product) => product.status === "active"
  );

  // Track every database product ID, including inactive and archived products.
  const databaseProductIds = new Set<number>(
    allDatabaseRecords.map((product) => product.id)
  );

  // Prepare promotional images saved by the administrator.
  const promoImages = (homepageSettings?.promoTiles ?? []).map(
    (image) => ({
      key: image.key,
      imageUrl: image.imageUrl,
      alt: image.alt ?? "",
    })
  );

  // Prepare hero carousel images saved by the administrator.
  const heroImages = (homepageSettings?.heroSlides ?? []).map(
    (image) => ({
      key: image.key,
      imageUrl: image.imageUrl,
      alt: image.alt ?? "",
    })
  );

  // Prepare category images saved by the administrator.
  const categoryImages = (homepageSettings?.categoryImages ?? []).map(
    (image) => ({
      key: image.key,
      imageUrl: image.imageUrl,
      alt: image.alt ?? "",
    })
  );

  // Convert database categories into the homepage component format.
  const homepageCategories: Category[] = databaseCategories.map(
    (category) => ({
      slug: category.slug,
      name: category.name,
      tagline: category.tagline ?? "",
      emoji: category.emoji || "📦",
      imageUrl: category.imageUrl || undefined,
      color: category.color || "bg-slate-700",
    })
  );

  // Select and format farm and grocery products.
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
      emoji: product.emoji || "\u{1F4E6}",
      images: (product.images ?? []).map((image) => ({
        url: image.url,
        alt: image.alt ?? undefined,
        source: image.source,
        publicId: image.publicId ?? undefined,
        position: image.position,
      })),
    }));

  // Convert all active database products into the homepage product format.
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
      emoji: product.emoji || "\u{1F4E6}",
      images: (product.images ?? []).map((image) => ({
        url: image.url,
        alt: image.alt ?? undefined,
        source: image.source,
        publicId: image.publicId ?? undefined,
        position: image.position,
      })),
    })
  );

  // Create a lookup map for quickly finding database products by ID.
  const databaseProductById = new Map(
    allDatabaseProducts.map((product) => [product.id, product])
  );

  // Merge active database products into demo lists.
  // Never restore an inactive or archived database product as a demo item.
  const mergeDatabaseProducts = (
    demoProducts: StoreProduct[]
  ): StoreProduct[] =>
    demoProducts.flatMap((demoProduct) => {
      const databaseProduct = databaseProductById.get(demoProduct.id);

      if (databaseProduct) {
        return [databaseProduct];
      }

      if (databaseProductIds.has(demoProduct.id)) {
        return [];
      }

      return [demoProduct];
    });

  // Prepare the flash sales and accessories sections.
  const flashSalesProducts = mergeDatabaseProducts(flashSales);
  const accessoryProducts = mergeDatabaseProducts(accessories);

  // Find database products selected as top-selling by the administrator.
  const flaggedTopSelling = allDatabaseProducts.filter(
    (product) =>
      databaseProducts.find((p) => p.id === product.id)?.topSelling === true
  );

  // Find database products selected as trending by the administrator.
  const flaggedTrending = allDatabaseProducts.filter(
    (product) =>
      databaseProducts.find((p) => p.id === product.id)?.trending === true
  );

  // Find database products selected as featured by the administrator.
  const flaggedFeatured = allDatabaseProducts.filter(
    (product) =>
      databaseProducts.find((p) => p.id === product.id)?.featured === true
  );

  // Use administrator-selected products when available.
  // Otherwise, retain the original demo products as a fallback.
  const topSellingProducts =
    flaggedTopSelling.length > 0
      ? flaggedTopSelling
      : mergeDatabaseProducts(topSelling);

  const fashionProducts =
    flaggedTrending.length > 0
      ? flaggedTrending
      : mergeDatabaseProducts(trendingFashion);

  const shoeProducts =
    flaggedFeatured.length > 0
      ? flaggedFeatured
      : mergeDatabaseProducts(featuredShoes);

  // Render the complete Saminovate homepage.
  return (
    <main className="mx-auto w-full max-w-7xl flex-1 space-y-8 p-4">
      {/* Display the homepage hero carousel. */}
      <HeroCarousel images={heroImages} />

      {/* Display the existing promotional tiles. */}
      <PromoTiles images={promoImages} />

      {/* Display flash sale products and countdown. */}
      <ProductRow
        variant="red"
        title="Flash Sales"
        href="/deals"
        products={flashSalesProducts}
        extra={<FlashCountdown />}
      />

      {/* Display product categories using administrator-managed images. */}
      <CategoryGrid categories={homepageCategories} images={categoryImages} />

      {/* Display top-selling products. */}
      <ProductRow
        title="Top selling items"
        href="/category/appliances"
        products={topSellingProducts}
      />

      {/* Display farm products when available. */}
      {farmProducts.length > 0 && (
        <ProductRow
          variant="dark"
          title="Farm Fresh & Groceries"
          subtitle="Fresh farm products and poultry"
          href="/category/farm-groceries"
          products={farmProducts}
        />
      )}

      {/* Display mobile accessories. */}
      <ProductRow
        variant="dark"
        title="Mobile Accessories"
        subtitle="Hot deals on phone gear"
        href="/category/phones-tablets"
        products={accessoryProducts}
      />

      {/* Display trending fashion products. */}
      <ProductRow
        variant="dark"
        title="Trending Fashion"
        href="/category/fashion"
        products={fashionProducts}
      />

      {/* Display featured shoe products. */}
      <ProductRow
        variant="dark"
        title="Featured picks"
        subtitle="Shoes for everyone"
        href="/category/fashion"
        products={shoeProducts}
      />

      {/* Display recently viewed products. */}
      <RecentlyViewed />

      {/* Display the store services information. */}
      <ServicesStrip />

      {/* Display the store introduction. */}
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

// Wrap the homepage in Suspense for request-dependent rendering.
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
