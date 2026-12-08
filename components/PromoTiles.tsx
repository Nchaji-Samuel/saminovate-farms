
import Link from "next/link";
import { SITE } from "@/lib/site";
import SafeImage from "./SafeImage";

type HomepageImage = {
  key: string;
  imageUrl: string;
  alt: string;
};

type PromoTilesProps = {
  images?: HomepageImage[];
};

const tiles = [
  {
    key: "flash-deals",
    title: "Flash Deals",
    text: "Today only",
    href: "/deals",
    color: "bg-red-600",
    emoji: "\u26A1",
  },
  {
    key: "farm-fresh",
    title: "Farm Fresh",
    text: "Straight from farms",
    href: "/category/farm-groceries",
    color: "bg-green-700",
    emoji: "\u{1F33E}",
  },
  {
    key: "delivery-info",
    title: "Delivery Info",
    text: "How we deliver",
    href: "/delivery",
    color: "bg-teal-600",
    emoji: "\u{1F4E6}",
  },
  {
    key: "call-to-order",
    title: "Call to Order",
    text: SITE.phone,
    href: "/contact",
    color: "bg-pink-600",
    emoji: "\u260E\uFE0F",
  },
  {
    key: "returns",
    title: "Returns",
    text: "Easy and clear",
    href: "/returns",
    color: "bg-orange-600",
    emoji: "\u21A9\uFE0F",
  },
  {
    key: "gift-ideas",
    title: "Gift Ideas",
    text: "For every budget",
    href: "/category/fashion",
    color: "bg-purple-600",
    emoji: "\u{1F381}",
  },
];

export default function PromoTiles({
  images = [],
}: PromoTilesProps) {
  return (
    <section aria-labelledby="essentials" className="min-w-0">
      <h2
        id="essentials"
        className="mb-3 text-lg font-bold text-orange-700 sm:text-xl"
      >
        Your essentials all in one place
      </h2>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-6">
        {tiles.map((tile) => {
          const uploadedImage = images.find(
            (image) =>
              image.key === tile.key &&
              Boolean(image.imageUrl)
          );

          const hasUploadedImage = Boolean(
            uploadedImage?.imageUrl
          );

          return (
            <Link
              key={tile.key}
              href={tile.href}
              className={`relative flex min-h-32 aspect-[4/3] min-w-0 flex-col justify-between overflow-hidden rounded-xl p-2.5 text-white transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-500 focus-visible:ring-offset-2 sm:min-h-36 sm:p-3 ${tile.color}`}
            >
              {hasUploadedImage && uploadedImage && (
                <>
                  <SafeImage
                    src={uploadedImage.imageUrl}
                    alt={uploadedImage.alt || tile.title}
                    sizes="(min-width: 1024px) 16vw, (min-width: 640px) 33vw, 50vw"
                    className="absolute inset-0"
                    priority={tile.key === "delivery-info"}
                    fallback={null}
                  />

                  <span
                    aria-hidden="true"
                    className="absolute inset-0 bg-black/40"
                  />
                </>
              )}

              <span className="relative z-10 break-words text-xs font-semibold sm:text-sm">
                {tile.title}
              </span>

              {!hasUploadedImage && (
                <span
                  aria-hidden="true"
                  className="relative z-10 text-4xl sm:text-5xl"
                >
                  {tile.emoji}
                </span>
              )}

              <span className="relative z-10 break-words text-[11px] leading-snug sm:text-xs">
                {tile.text}
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
