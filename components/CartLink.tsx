"use client";

import Link from "next/link";
import { useCart } from "./CartProvider";

export default function CartLink() {
  const { count } = useCart();

  return (
    <Link
      href="/cart"
      aria-label={`Cart, ${count} ${count === 1 ? "item" : "items"}`}
      className="flex items-center gap-1 font-semibold"
    >
      Cart
      {count > 0 && (
        <span className="rounded-full bg-orange-500 px-2 py-0.5 text-xs text-white">
          {count}
        </span>
      )}
    </Link>
  );
}