import Link from "next/link";
import CurrentYear from "./CurrentYear";
import { getFooterSettings } from "@/lib/footer";

export default async function Footer() {
  const { storeName, storeDescription, phone, email, columns } =
    await getFooterSettings();

  return (
    <footer className="mt-10 bg-zinc-900 text-zinc-300">
      <div className="mx-auto grid w-full max-w-7xl grid-cols-1 gap-8 px-4 py-8 sm:grid-cols-2 sm:gap-10 sm:py-10 lg:grid-cols-4">
        <div className="min-w-0">
          <p className="text-xl font-extrabold text-white sm:text-2xl">
            {storeName}
          </p>

          <p className="mt-3 max-w-sm text-sm leading-relaxed">
            {storeDescription}
          </p>

          <div className="mt-4 space-y-2 text-sm">
            <p className="break-words">{phone}</p>
            <p className="break-all">{email}</p>
            <Link
              href="/track-order"
              className="inline-block pt-2 font-semibold text-white transition-colors hover:text-green-400 hover:underline"
            >
              Track Order
            </Link>
          </div>
        </div>

        {columns.map((col) => (
          <nav key={col.title} aria-label={col.title} className="min-w-0">
            <h3 className="mb-3 font-semibold text-white">{col.title}</h3>

            <ul className="space-y-3 text-sm">
              {col.links.map((link) => (
                <li key={link.label}>
                  <Link
                    href={link.href}
                    className="inline-block py-0.5 transition-colors hover:text-white hover:underline"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>

      <div className="border-t border-zinc-700 px-4 py-5 text-center text-xs leading-relaxed">
        <p>
          &copy; <CurrentYear /> {storeName}. All rights reserved.
        </p>
      </div>
    </footer>
  );
}