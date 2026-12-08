import Link from "next/link";
import { categories } from "@/lib/products";
import CartLink from "./CartLink";
import AccountLink from "./AccountLink";

export default function Header() {
  return (
    <header className="sticky top-0 z-40 bg-white shadow-sm">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-3 py-3 sm:px-4 lg:flex-nowrap">
        <Link
          href="/"
          aria-label="Saminovate Farms home"
          className="order-1 whitespace-nowrap text-lg font-extrabold text-green-700 sm:text-2xl"
        >
          Saminovate Farms
        </Link>

        <div className="order-2 ml-auto flex shrink-0 items-center gap-3 lg:order-3 lg:gap-4">
          <AccountLink />

          <Link
            href="/track-order"
            className="hidden text-sm font-semibold text-green-700 hover:text-green-800 sm:inline"
          >
            Track Order
          </Link>

          <Link
            href="/help"
            className="hidden text-sm hover:text-green-700 lg:inline"
          >
            Help
          </Link>

          <CartLink />
        </div>

        <form
          action="/search"
          role="search"
          className="order-3 flex w-full min-w-0 basis-full flex-none lg:order-2 lg:w-auto lg:basis-0 lg:flex-1"
        >
          <input
            name="q"
            dir="ltr"
            maxLength={100}
            aria-label="Search products, brands and categories"
            placeholder="Search products, brands and categories"
            className="min-h-11 w-full min-w-0 rounded-l-full bg-gray-100 px-4 py-2.5 text-base text-gray-900 placeholder:text-gray-500 outline-none focus:ring-2 focus:ring-green-600 sm:text-sm"
          />

          <button
            type="submit"
            className="min-h-11 shrink-0 rounded-r-full bg-green-600 px-3 py-2.5 text-sm font-semibold text-white hover:bg-green-700 sm:px-6"
          >
            Search
          </button>
        </form>
      </div>

      <nav
        aria-label="Categories"
        className="border-t border-gray-100"
      >
        <ul className="mx-auto flex max-w-7xl gap-5 overflow-x-auto whitespace-nowrap px-3 py-2 text-sm sm:gap-6 sm:px-4">
          {categories.map((category) => (
            <li key={category.slug} className="shrink-0">
              <Link
                href={`/category/${category.slug}`}
                className="transition-colors hover:text-green-700"
              >
                {category.name}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}