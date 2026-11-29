
import Link from "next/link";
import CurrentYear from "./CurrentYear";
import { SITE } from "@/lib/site";

const columns = [
  {
    title: "Customer care",
    links: [
      ["Help center", "/help"],
      ["Delivery information", "/delivery"],
      ["Returns & refunds", "/returns"],
      ["Contact us", "/contact"],
      ["FAQs", "/faqs"],
    ],
  },
  {
    title: "Saminovate Farms",
    links: [
      ["About us", "/about"],
      ["Privacy policy", "/privacy"],
      ["Terms of service", "/terms"],
    ],
  },
  {
    title: "Shop",
    links: [
      ["Farm & Groceries", "/category/farm-groceries"],
      ["Fashion", "/category/fashion"],
      ["Appliances", "/category/appliances"],
      ["Phones & Tablets", "/category/phones-tablets"],
    ],
  },
];

export default function Footer() {
  return (
    <footer className="mt-10 bg-zinc-900 text-zinc-300">
      <div className="mx-auto grid w-full max-w-7xl grid-cols-1 gap-8 px-4 py-8 sm:grid-cols-2 sm:gap-10 sm:py-10 lg:grid-cols-4">
        <div className="min-w-0">
          <p className="text-xl font-extrabold text-white sm:text-2xl">
            {SITE.name}
          </p>

          <p className="mt-3 max-w-sm text-sm leading-relaxed">
            Farm fresh produce and everyday essentials, delivered across Ghana.
          </p>

          <div className="mt-4 space-y-2 text-sm">
            <p className="break-words">{SITE.phone}</p>
            <p className="break-all">{SITE.email}</p>
          </div>
        </div>

        {columns.map((col) => (
          <nav key={col.title} aria-label={col.title} className="min-w-0">
            <h3 className="mb-3 font-semibold text-white">
              {col.title}
            </h3>

            <ul className="space-y-3 text-sm">
              {col.links.map(([label, href]) => (
                <li key={label}>
                  <Link
                    href={href}
                    className="inline-block py-0.5 transition-colors hover:text-white hover:underline"
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>

      <div className="border-t border-zinc-700 px-4 py-5 text-center text-xs leading-relaxed">
        <p>
          &copy; <CurrentYear /> {SITE.name}. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
