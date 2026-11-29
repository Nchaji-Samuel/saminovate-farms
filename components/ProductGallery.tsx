
"use client";

import { useState } from "react";
import SafeImage from "./SafeImage";

type Props = {
  name: string;
  emoji: string;
  images: string[];
};

type GallerySelection = {
  imageSetKey: string;
  index: number;
};

export default function ProductGallery({
  name,
  emoji,
  images,
}: Props) {
  const [selection, setSelection] = useState<GallerySelection>({
    imageSetKey: "",
    index: 0,
  });

  const imageSetKey = JSON.stringify(images);

  const selectedIndex =
    selection.imageSetKey === imageSetKey ? selection.index : 0;

  const activeIndex = Math.min(
    selectedIndex,
    Math.max(images.length - 1, 0)
  );

  const activeImage = images[activeIndex];

  function selectImage(index: number) {
    setSelection({
      imageSetKey,
      index,
    });
  }

  return (
    <section
      aria-label={`${name} product images`}
      className="min-w-0"
    >
      <div className="relative aspect-square max-h-[480px] w-full overflow-hidden rounded-xl bg-gray-100 sm:rounded-2xl">
        {activeImage ? (
          <SafeImage
            key={activeImage}
            src={activeImage}
            alt={name}
            sizes="(min-width: 1024px) 420px, (min-width: 640px) 50vw, 100vw"
            priority
            fit="contain"
            fallback={
              <div
                aria-hidden="true"
                className="absolute inset-0 flex items-center justify-center text-7xl sm:text-9xl"
              >
                {emoji}
              </div>
            }
          />
        ) : (
          <div
            aria-hidden="true"
            className="flex h-full items-center justify-center text-7xl sm:text-9xl"
          >
            {emoji}
          </div>
        )}
      </div>

      {images.length > 1 && (
        <div
          aria-label="Choose product image"
          className="mt-3 flex min-w-0 gap-2 overflow-x-auto overscroll-x-contain pb-2"
        >
          {images.map((src, index) => (
            <button
              key={`${src}-${index}`}
              type="button"
              onClick={() => selectImage(index)}
              aria-label={`Show image ${index + 1} of ${images.length}`}
              aria-pressed={index === activeIndex}
              className={`relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border-2 transition sm:h-[72px] sm:w-[72px] ${
                index === activeIndex
                  ? "border-green-700"
                  : "border-gray-200 hover:border-gray-400"
              } focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-600 focus-visible:ring-offset-2`}
            >
              <SafeImage
                src={src}
                alt=""
                sizes="72px"
                fit="cover"
                fallback={
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 bg-gray-200"
                  />
                }
              />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
