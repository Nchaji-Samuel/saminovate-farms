
"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import SafeImage from "./SafeImage";

type HomepageImage = {
  key: string;
  imageUrl: string;
  alt: string;
};

type HeroCarouselProps = {
  images?: HomepageImage[];
};

const slides = [
  {
    key: "hero-1",
    kicker: "FARM FRESH WEEK",
    title: "Fresh from Northern Ghana,",
    accent: "straight to your door",
    text: "Eggs, yams, shea butter and more from trusted farms.",
    cta: "Shop Farm & Groceries",
    href: "/category/farm-groceries",
    bg: "bg-green-800",
    accentColor: "text-lime-300",
    emoji: "🌽",
  },
  {
    key: "hero-2",
    kicker: "BIG DEALS",
    title: "Big deals,",
    accent: "bigger savings",
    text: "Limited quantity. Terms apply.",
    cta: "Shop Electronics",
    href: "/category/electronics",
    bg: "bg-zinc-900",
    accentColor: "text-orange-400",
    emoji: "📱",
  },
  {
    key: "hero-3",
    kicker: "STYLE UPDATE",
    title: "New season fashion,",
    accent: "great prices",
    text: "Sneakers, tees and traditional wear.",
    cta: "Shop Fashion",
    href: "/category/fashion",
    bg: "bg-stone-800",
    accentColor: "text-amber-300",
    emoji: "👟",
  },
  {
    key: "hero-4",
    kicker: "HOME ESSENTIALS",
    title: "Upgrade your kitchen,",
    accent: "spend less",
    text: "Blenders, fans, irons and more.",
    cta: "Shop Appliances",
    href: "/category/appliances",
    bg: "bg-slate-800",
    accentColor: "text-sky-300",
    emoji: "🥤",
  },
];

export default function HeroCarousel({
  images = [],
}: HeroCarouselProps) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (paused || reduce) return;

    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % slides.length);
    }, 5000);

    return () => window.clearInterval(timer);
  }, [paused]);

  const slide = slides[index];

  const uploadedImage = images.find(
    (image) => image.key === slide.key
  );

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Promotions"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setPaused(false);
        }
      }}
      className={`relative min-w-0 overflow-hidden rounded-xl text-white ${slide.bg}`}
    >
      <SafeImage
        key={uploadedImage?.imageUrl ?? index}
        src={
          uploadedImage?.imageUrl ||
          `/images/banners/${index + 1}.jpg`
        }
        alt={uploadedImage?.alt || ""}
        sizes="(min-width: 1280px) 1200px, 100vw"
        priority={index === 0}
        fallback={
          <div
            aria-hidden="true"
            className="absolute right-6 top-1/2 hidden -translate-y-1/2 text-8xl opacity-70 sm:right-12 sm:block sm:text-9xl"
          >
            {slide.emoji}
          </div>
        }
      />

      <div
        aria-hidden="true"
        className="absolute inset-0 bg-black/45"
      />

      <div className="relative z-10 flex min-h-64 items-center px-4 py-10 sm:min-h-80 sm:px-8 md:px-12">
        <div className="w-full max-w-xl pb-5 sm:pb-3">
          <p className="text-[10px] font-semibold tracking-widest sm:text-xs">
            • {slide.kicker}
          </p>

          <h1 className="mt-3 text-2xl font-bold leading-tight sm:text-4xl md:text-5xl">
            {slide.title}{" "}
            <span className={slide.accentColor}>
              {slide.accent}
            </span>
          </h1>

          <p className="mt-3 max-w-md text-xs leading-relaxed text-gray-100 sm:text-sm">
            {slide.text}
          </p>

          <Link
            href={slide.href}
            className="mt-5 inline-flex min-h-11 items-center rounded-full bg-white px-5 py-2 text-sm font-semibold text-gray-900 transition hover:bg-gray-100 sm:mt-6 sm:px-6"
          >
            {slide.cta} →
          </Link>
        </div>
      </div>

      <div
        className="absolute bottom-3 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2"
        aria-label="Choose promotion"
      >
        {slides.map((item, slideIndex) => (
          <button
            key={item.key}
            type="button"
            aria-label={`Show slide ${slideIndex + 1}: ${item.kicker}`}
            aria-pressed={slideIndex === index}
            onClick={() => setIndex(slideIndex)}
            className={`min-h-6 min-w-6 rounded-full p-2 transition-all ${
              slideIndex === index
                ? "bg-white"
                : "bg-white/50 hover:bg-white/80"
            }`}
          >
            <span
              className={`block h-1.5 rounded-full ${
                slideIndex === index ? "w-5 bg-green-700" : "w-2 bg-white"
              }`}
            />
          </button>
        ))}
      </div>
    </section>
  );
}
