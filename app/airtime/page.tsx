
import Link from "next/link";

// Display an information page for the upcoming Airtime service.
export default function AirtimePage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-50 px-4 py-12">
      <section className="w-full max-w-xl rounded-2xl border border-gray-100 bg-white p-7 text-center shadow-sm sm:p-10">
        {/* Display the service category icon. */}
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-orange-50 text-4xl">
          <span aria-hidden="true">{"\u{1F4F1}"}</span>
        </div>

        {/* Introduce the upcoming Airtime service. */}
        <p className="mt-6 text-sm font-bold uppercase tracking-widest text-orange-600">
          SAMINOVATE Farms
        </p>

        <h1 className="mt-3 text-3xl font-extrabold text-gray-900">
          Airtime Top-Up
        </h1>

        {/* Clearly communicate that purchases are not available yet. */}
        <span className="mt-4 inline-block rounded-full bg-orange-100 px-4 py-2 text-sm font-bold text-orange-700">
          Coming Soon
        </span>

        <p className="mt-5 text-sm leading-7 text-gray-600 sm:text-base">
          We are working on bringing you a convenient way to purchase mobile
          airtime. This service is not available for purchase yet. Please check
          back soon.
        </p>

        {/* Return customers to the main digital services page. */}
        <Link
          href="/"
          className="mt-8 inline-flex items-center justify-center rounded-lg bg-orange-600 px-6 py-3 text-sm font-bold text-white transition hover:bg-orange-700"
        >
          Back to Home
        </Link>

        {/* Allow customers to explore the available Data service. */}
        <div className="mt-5">
          <Link
            href="/data-bundles"
            className="text-sm font-semibold text-gray-600 underline decoration-orange-400 underline-offset-4 hover:text-orange-600"
          >
            Explore Data Bundles
          </Link>
        </div>
      </section>
    </main>
  );
}
