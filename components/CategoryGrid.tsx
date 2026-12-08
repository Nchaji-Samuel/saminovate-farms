
import Link from "next/link";
import type { Category } from "@/lib/products";
import SafeImage from "./SafeImage";

// Describe the images supplied by the homepage settings.
type CategoryImage = {
  key: string;
  imageUrl: string;
  alt: string;
};

// Display the existing shopping categories and Data & Airtime.
export default function CategoryGrid({
  categories,
  images = [],
}: {
  categories: Category[];
  images?: CategoryImage[];
}) {
  // Match saved homepage images to their category keys.
  const imageByKey = new Map(images.map((image) => [image.key, image]));

  // Find the image uploaded for the Data & Airtime tile.
  const dataAirtimeImage = imageByKey.get("data-airtime");

  return (
    <section aria-labelledby="shop-by-category" className="min-w-0">
      {/* Display the existing category section heading. */}
      <h2
        id="shop-by-category"
        className="mb-3 text-lg font-bold text-gray-900 sm:text-xl"
      >
        Shop by Category
      </h2>

      {/* Display the existing categories and Data & Airtime. */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4 xl:grid-cols-6">
        {/* Display active product categories supplied by the database. */}
        {categories.map((category) => {

          return (
            <Link
              key={category.slug}
              href={`/category/${category.slug}`}
              className={`group relative flex min-h-36 aspect-[4/3] flex-col justify-between overflow-hidden rounded-xl p-2.5 text-white transition hover:brightness-110 sm:min-h-40 sm:p-3 ${category.color}`}
            >
              {/* Display the category's uploaded image or its emoji fallback. */}
              {category.imageUrl ? (
                <SafeImage
                  src={category.imageUrl}
                  alt=""
                  sizes="(min-width: 1280px) 180px, (min-width: 640px) 30vw, 45vw"
                  fallback={
                    <span
                      aria-hidden="true"
                      className="absolute inset-0 flex items-center justify-center text-5xl opacity-60 sm:text-6xl"
                    >
                      {category.emoji}
                    </span>
                  }
                />
              ) : (
                <span
                  aria-hidden="true"
                  className="absolute inset-0 flex items-center justify-center text-5xl opacity-60 sm:text-6xl"
                >
                  {category.emoji}
                </span>
              )}

              {/* Improve category text readability. */}
              <span
                aria-hidden="true"
                className="absolute inset-0 bg-black/30 transition group-hover:bg-black/40"
              />

              {/* Display the category name and arrow. */}
              <span className="relative z-10 flex items-center justify-between gap-1 text-xs font-bold sm:text-sm">
                <span className="min-w-0 break-words">
                  {category.name}
                </span>

                <span aria-hidden="true" className="shrink-0">
                  {"\u2192"}
                </span>
              </span>

              {/* Display the existing category tagline. */}
              <span className="relative z-10 w-fit max-w-full rounded-full bg-white px-2.5 py-1 text-[10px] font-bold text-gray-900 sm:px-3 sm:text-[11px]">
                {category.tagline}
              </span>
            </Link>
          );
        })}

        {/* Display Data & Airtime as a separate digital services category. */}
        <Link
          href="/data-bundles"
          className="group relative flex min-h-36 aspect-[4/3] flex-col justify-between overflow-hidden rounded-xl bg-gradient-to-br from-blue-700 to-indigo-800 p-2.5 text-white transition hover:brightness-110 sm:min-h-40 sm:p-3"
        >
          {/* Show the administrator-uploaded image when available. */}
          {dataAirtimeImage?.imageUrl ? (
            <SafeImage
              src={dataAirtimeImage.imageUrl}
              alt={dataAirtimeImage.alt || "Data and Airtime"}
              sizes="(min-width: 1280px) 180px, (min-width: 640px) 30vw, 45vw"
              fallback={
                <span
                  aria-hidden="true"
                  className="absolute inset-0 flex items-center justify-center text-6xl opacity-70 sm:text-7xl"
                >
                  {"\u{1F4F6}"}
                </span>
              }
            />
          ) : (
            /* Use the connectivity icon when no image has been uploaded. */
            <span
              aria-hidden="true"
              className="absolute inset-0 flex items-center justify-center text-6xl opacity-70 sm:text-7xl"
            >
              {"\u{1F4F6}"}
            </span>
          )}

          {/* Improve the text contrast over the image. */}
          <span
            aria-hidden="true"
            className="absolute inset-0 bg-black/30 transition group-hover:bg-black/40"
          />

          {/* Display the Data & Airtime category name and arrow. */}
          <span className="relative z-10 flex items-center justify-between gap-1 text-xs font-bold sm:text-sm">
            <span className="min-w-0 break-words">
              Data &amp; Airtime
            </span>

            <span aria-hidden="true" className="shrink-0">
              {"\u2192"}
            </span>
          </span>

          {/* Explain what customers can find in this category. */}
          <span className="relative z-10 w-fit max-w-full rounded-full bg-white px-2.5 py-1 text-[10px] font-bold text-gray-900 sm:px-3 sm:text-[11px]">
            Explore Bundles
          </span>
        </Link>
      </div>
    </section>
  );
}
