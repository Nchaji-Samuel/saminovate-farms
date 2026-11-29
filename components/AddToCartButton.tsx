
"use client";

import Link from "next/link";
import { useState } from "react";
import { useCart } from "./CartProvider";

export default function AddToCartButton({
  id,
}: {
  id: number;
}) {
  const { add, lines, limitFor } = useCart();
  const [added, setAdded] = useState(false);

  const inCart = lines.find((line) => line.id === id)?.qty ?? 0;
  const atLimit = inCart >= limitFor(id);

  function handleAdd() {
    if (atLimit) return;

    add(id, 1);
    setAdded(true);
  }

  return (
    <div className="mt-5 w-full min-w-0">
      <button
        type="button"
        disabled={atLimit}
        onClick={handleAdd}
        aria-label={
          atLimit
            ? "Maximum quantity already in cart"
            : "Add one item to cart"
        }
        className="min-h-12 w-full rounded-lg bg-green-700 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-green-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-gray-300 disabled:text-gray-600 sm:text-base"
      >
        {atLimit ? "Maximum quantity in cart" : "Add to cart"}
      </button>

      {added && (
        <p
          role="status"
          aria-live="polite"
          className="mt-3 break-words text-sm text-green-700"
        >
          Added to your cart.{" "}
          <Link
            href="/cart"
            className="font-semibold underline underline-offset-2"
          >
            View cart
          </Link>
        </p>
      )}
    </div>
  );
}
