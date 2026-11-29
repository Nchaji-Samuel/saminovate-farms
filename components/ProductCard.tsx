
import Link from "next/link";
import type { Product } from "@/lib/products";
import SafeImage from "./SafeImage";

export default function ProductCard({ product }: { product: Product }) {
  const {
    id,
    name,
    price,
    oldPrice,
    rating,
    reviews,
    stock,
    emoji,
    images,
  } = product;

  const hasDiscount =
    oldPrice !== undefined && oldPrice > price;

  const discount = hasDiscount
    ? Math.round(((oldPrice - price) / oldPrice) * 100)
    : 0;

  const savings = hasDiscount ? oldPrice - price : 0;
  const lowStock = stock !== undefined && stock <= 3;

  const firstImage = images
    ?.slice()
    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))[0];

  const imageSrc =
    firstImage?.url || `/images/products/${id}.jpg`;

  return (
    <Link
      href={`/products/${id}`}
      className="group block w-[min(44vw,192px)] min-w-0 shrink-0 snap-start overflow-hidden rounded-lg bg-white text-gray-900 shadow-sm transition-shadow hover:shadow-lg"
    >
      <div className="relative aspect-square w-full overflow-hidden bg-gray-100">
        <SafeImage
          src={imageSrc}
          alt={firstImage?.alt || name}
          sizes="(max-width: 640px) 44vw, 192px"
          priority={id === 1}
          fallback={
            <div
              aria-hidden="true"
              className="absolute inset-0 flex items-center justify-center text-5xl sm:text-6xl"
            >
              {emoji}
            </div>
          }
        />

        {hasDiscount && (
          <span className="absolute left-2 top-2 rounded bg-red-600 px-2 py-1 text-xs font-bold text-white">
            {discount}% OFF
          </span>
        )}
      </div>

      {stock !== undefined && (
        <p
          className={`px-1 py-1 text-center text-[11px] sm:text-xs ${
            lowStock
              ? "bg-red-50 text-red-700"
              : "bg-amber-50 text-amber-700"
          }`}
        >
          {lowStock ? `${stock} items left` : `${stock} items in stock`}
        </p>
      )}

      <div className="p-2.5 sm:p-3">
        <h3 className="line-clamp-2 min-h-10 text-xs font-medium leading-5 sm:text-sm">
          {name}
        </h3>

        {rating !== undefined && (
          <p className="mt-1 text-xs text-gray-500">
            <span className="text-amber-500">★</span>{" "}
            {rating}
            {reviews !== undefined && ` (${reviews})`}
          </p>
        )}

        <p className="mt-2 break-words text-base font-bold text-gray-900 sm:text-lg">
          GH₵{price.toLocaleString("en-GH")}
        </p>

        {hasDiscount && (
          <>
            <p className="text-xs text-gray-500 line-through">
              GH₵{oldPrice.toLocaleString("en-GH")}
            </p>

            <p className="mt-1 text-xs font-bold text-green-700">
              You save GH₵{savings.toLocaleString("en-GH")}
            </p>
          </>
        )}
      </div>
    </Link>
  );
}
