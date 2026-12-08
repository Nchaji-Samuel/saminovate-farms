// Import React Suspense for handling runtime page content.
import { Suspense } from "react";

// Import Next.js navigation and request-context utilities.
import Link from "next/link";
import { connection } from "next/server";

// Import the existing safe image component.
import SafeImage from "@/components/SafeImage";

// Import the database connection and homepage settings model.
import { connectDB } from "@/lib/db";
import { HomepageSettings } from "@/lib/models/HomepageSettings";

// Describe the network options customers can choose from.
type NetworkOption = {
  name: string;
  description: string;
  href: string;
  initials: string;
  background: string;
  imageKey: string;
};

// Describe the saved network image information.
type NetworkImage = {
  key: string;
  imageUrl: string;
  alt?: string;
};

// List the supported networks and their administrator-managed image keys.
const networks: NetworkOption[] = [
  {
    name: "MTN",
    description: "Browse available MTN data bundles.",
    href: "/data-bundles/mtn",
    initials: "MTN",
    background: "from-yellow-400 to-amber-500",
    imageKey: "data-mtn",
  },
  {
    name: "Telecel",
    description: "Explore available Telecel data bundles.",
    href: "/data-bundles/telecel",
    initials: "TELECEL",
    background: "from-red-600 to-rose-700",
    imageKey: "data-telecel",
  },
  {
    name: "AirtelTigo iShare",
    description: "Choose from available iShare data packages.",
    href: "/data-bundles/airteltigo/ishare",
    initials: "iSHARE",
    background: "from-blue-600 to-indigo-700",
    imageKey: "data-airteltigo-ishare",
  },
  {
    name: "AirtelTigo BigTime",
    description: "Explore available BigTime data packages.",
    href: "/data-bundles/airteltigo/bigtime",
    initials: "BIGTIME",
    background: "from-cyan-600 to-blue-700",
    imageKey: "data-airteltigo-bigtime",
  },
];

// Display a loading placeholder while runtime data is being retrieved.
function DataBundlesLoading() {
  return (
    <main className="min-h-screen bg-gray-50 px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="animate-pulse">
          <div className="mx-auto h-4 w-40 rounded bg-gray-200" />

          <div className="mx-auto mt-5 h-9 max-w-sm rounded bg-gray-200" />

          <div className="mx-auto mt-4 h-4 max-w-xl rounded bg-gray-200" />

          <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {networks.map((network) => (
              <div
                key={network.href}
                className="rounded-2xl border border-gray-200 bg-white p-4"
              >
                <div className="aspect-[4/3] rounded-xl bg-gray-200" />

                <div className="mt-5 h-5 w-3/4 rounded bg-gray-200" />

                <div className="mt-3 h-4 rounded bg-gray-200" />

                <div className="mt-2 h-4 w-2/3 rounded bg-gray-200" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}

// Retrieve the administrator-managed images and render the network cards.
// This asynchronous component is placed inside Suspense below.
async function DataBundlesContent() {
  // Wait for the current request context.
  // This opts the database-dependent section into runtime rendering.
  await connection();

  // Connect to MongoDB before retrieving saved image settings.
  await connectDB();

  // Retrieve the homepage settings containing administrator-uploaded images.
  const homepageSettings = await HomepageSettings.findById("homepage").lean();

  // Read the saved category images using the expected image structure.
  const categoryImages = (
    homepageSettings?.categoryImages ?? []
  ) as unknown as NetworkImage[];

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        {/* Provide a link back to the main homepage. */}
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm font-semibold text-gray-600 transition hover:text-orange-600"
        >
          <span aria-hidden="true">{"\u2190"}</span>
          Back to Home
        </Link>

        {/* Introduce the network selection page. */}
        <header className="mt-8 text-center">
          <p className="text-sm font-bold uppercase tracking-widest text-orange-600">
            SAMINOVATE Farms
          </p>

          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-gray-900 sm:text-4xl">
            Choose Your Network
          </h1>

          <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-gray-600 sm:text-base">
            Select your preferred network or bundle category to view available
            data plans and prices.
          </p>
        </header>

        {/* Display each network as a separate selectable card. */}
        <section
          aria-label="Available data networks"
          className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4"
        >
          {networks.map((network) => {
            // Find the image uploaded for this particular network.
            const savedImage = categoryImages.find(
              (image) => image.key === network.imageKey
            );

            // Prepare the original gradient and initials as a fallback.
            const fallback = (
              <div
                className={`flex h-full w-full items-center justify-center rounded-xl bg-gradient-to-br ${network.background} text-white`}
              >
                <span className="text-2xl font-black tracking-tight sm:text-3xl">
                  {network.initials}
                </span>
              </div>
            );

            return (
              <Link
                key={network.href}
                href={network.href}
                className="group rounded-2xl border border-gray-200 bg-white p-4 shadow-sm transition duration-200 hover:-translate-y-1 hover:border-orange-300 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
              >
                {/* Display the saved administrator image or the fallback. */}
                <div className="relative aspect-[4/3] overflow-hidden rounded-xl">
                  {savedImage?.imageUrl ? (
                    <SafeImage
                      src={savedImage.imageUrl}
                      alt={
                        savedImage.alt?.trim() ||
                        `${network.name} data bundles`
                      }
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                      fallback={fallback}
                      className="z-0"
                    />
                  ) : (
                    fallback
                  )}
                </div>

                {/* Show the network name and a short description. */}
                <div className="mt-5">
                  <h2 className="text-lg font-bold text-gray-900">
                    {network.name}
                  </h2>

                  <p className="mt-2 min-h-12 text-sm leading-6 text-gray-500">
                    {network.description}
                  </p>
                </div>

                {/* Indicate that customers can open the selected network. */}
                <div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-4">
                  <span className="text-sm font-bold text-orange-600">
                    View Plans
                  </span>

                  <span
                    aria-hidden="true"
                    className="text-xl font-bold text-orange-600 transition-transform group-hover:translate-x-1"
                  >
                    {"\u2192"}
                  </span>
                </div>
              </Link>
            );
          })}
        </section>

        {/* Explain how customers can purchase and receive their data bundles. */}
        <div className="mt-10 rounded-xl border border-blue-100 bg-blue-50 p-5">
          <h2 className="font-bold text-gray-900">
            How to purchase data
          </h2>

          <p className="mt-2 text-sm leading-6 text-gray-600">
            Choose a network, select your preferred bundle, enter the
            recipient&apos;s phone number and complete payment. Once your
            payment is confirmed, we&apos;ll promptly process your order and
            deliver the data bundle to the recipient&apos;s number.
          </p>
        </div>
      </div>
    </main>
  );
}

// Keep the page itself synchronous and place runtime content inside Suspense.
export default function DataBundlesPage() {
  return (
    <Suspense fallback={<DataBundlesLoading />}>
      <DataBundlesContent />
    </Suspense>
  );
}
