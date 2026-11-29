
import Link from "next/link";
import { categories } from "@/lib/products";
import SafeImage from "./SafeImage";

export default function CategoryGrid() {
  return (
    <section aria-labelledby="shop-by-category" className="min-w-0">
      <h2
        id="shop-by-category"
        className="mb-3 text-lg font-bold text-gray-900 sm:text-xl"
      >
        Shop by Category
      </h2>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4 xl:grid-cols-6">
        {categories.map((category) => (
          <Link
            key={category.slug}
            href={`/category/${category.slug}`}
            className={`group relative flex min-h-36 aspect-[4/3] flex-col justify-between overflow-hidden rounded-xl p-2.5 text-white transition hover:brightness-110 sm:min-h-40 sm:p-3 ${category.color}`}
          >
            <SafeImage
              src={`/images/categories/${category.slug}.jpg`}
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

            <span
              aria-hidden="true"
              className="absolute inset-0 bg-black/30 transition group-hover:bg-black/40"
            />

            <span className="relative z-10 flex items-center justify-between gap-1 text-xs font-bold sm:text-sm">
              <span className="min-w-0 break-words">
                {category.name}
              </span>
              <span aria-hidden="true" className="shrink-0">
                →
              </span>
            </span>

            <span className="relative z-10 w-fit max-w-full rounded-full bg-white px-2.5 py-1 text-[10px] font-bold text-gray-900 sm:px-3 sm:text-[11px]">
              {category.tagline}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
