
import Link from "next/link";
import type { ReactNode } from "react";
import type { Product } from "@/lib/products";
import ProductCard from "./ProductCard";

const styles = {
  red: {
    wrap: "bg-red-700 p-3 sm:p-5",
    title: "text-white",
    sub: "text-red-100",
    button: "bg-white text-red-700",
  },
  dark: {
    wrap: "bg-zinc-700 p-3 sm:p-5",
    title: "text-white",
    sub: "text-zinc-200",
    button: "bg-white text-zinc-800",
  },
  plain: {
    wrap: "",
    title: "text-gray-900",
    sub: "text-gray-600",
    button: "bg-zinc-800 text-white",
  },
} as const;

type Props = {
  title: string;
  subtitle?: string;
  href: string;
  products: Product[];
  variant?: keyof typeof styles;
  extra?: ReactNode;
};

export default function ProductRow({
  title,
  subtitle,
  href,
  products,
  variant = "plain",
  extra,
}: Props) {
  const s = styles[variant];

  return (
    <section className={`min-w-0 overflow-hidden rounded-xl ${s.wrap}`}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 sm:gap-3">
          <div className="min-w-0">
            <h2 className={`text-lg font-bold leading-tight sm:text-2xl ${s.title}`}>
              {title}
            </h2>

            {subtitle && (
              <p className={`mt-1 text-xs sm:text-sm ${s.sub}`}>
                {subtitle}
              </p>
            )}
          </div>

          {extra}
        </div>

        <Link
          href={href}
          className={`shrink-0 rounded-full px-3 py-2 text-xs font-semibold transition-opacity hover:opacity-90 sm:px-4 sm:text-sm ${s.button}`}
        >
          {"See All \u2192"}
        </Link>
      </div>

      <div
        className="flex min-w-0 snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain pb-3"
        aria-label={`${title} products`}
      >
        {products.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </section>
  );
}
