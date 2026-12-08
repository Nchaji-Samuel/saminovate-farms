
// Import Link for navigation between customer service pages.
import Link from "next/link";

// Define the information displayed on each homepage service category.
type Service = {
  name: string;
  description: string;
  initials: string;
  href: string;
  background: string;
  textColor: string;
  status?: string;
};

// Display only the two main service categories on the homepage.
const services: Service[] = [
  {
    name: "Data",
    description: "Browse affordable data bundles across our supported networks.",
    initials: "DATA",
    href: "/data-bundles",
    background: "bg-gradient-to-br from-blue-700 to-indigo-600",
    textColor: "text-white",
  },
  {
    name: "Airtime",
    description: "Mobile airtime top-up services are coming soon.",
    initials: "AIRTIME",
    href: "/airtime",
    background: "bg-gradient-to-br from-orange-400 to-orange-600",
    textColor: "text-white",
    status: "Coming soon",
  },
];

// Main homepage section for Data and Airtime services.
export default function DataBundleShowcase() {
  return (
    <section className="space-y-6">
      {/* Introduce the available digital services. */}
      <div className="rounded-2xl bg-white p-5 shadow-sm sm:p-7">
        <div className="flex items-center gap-2">
          {/* Display a connectivity symbol without encoding problems. */}
          <span className="text-2xl" aria-hidden="true">
            {"\u{1F4F6}"}
          </span>

          {/* Display the section heading. */}
          <h2 className="text-2xl font-extrabold tracking-tight text-gray-900 sm:text-3xl">
            Data &amp; Airtime
          </h2>
        </div>

        {/* Explain what customers can find in this section. */}
        <p className="mt-3 max-w-3xl text-sm leading-6 text-gray-600">
          Get connected with affordable mobile data bundles. Choose Data to
          explore available networks and bundle plans. Airtime services will
          be available soon.
        </p>
      </div>

      {/* Display the two main service categories. */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5">
        {services.map((service) => (
          // Make the entire service card clickable.
          <Link
            key={service.name}
            href={service.href}
            className="group block rounded-2xl border border-gray-100 bg-white p-4 shadow-sm transition hover:-translate-y-1 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 sm:p-5"
          >
            {/* Display the service's branded visual area. */}
            <div
              className={`flex aspect-[16/7] w-full items-center justify-center rounded-xl ${service.background} ${service.textColor}`}
            >
              <span className="text-3xl font-black tracking-tight sm:text-5xl">
                {service.initials}
              </span>
            </div>

            {/* Display the service name and description. */}
            <div className="mt-4 flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-gray-900 sm:text-xl">
                  {service.name}
                </h3>

                <p className="mt-1 text-sm leading-6 text-gray-500">
                  {service.description}
                </p>

                {/* Identify services that are not available yet. */}
                {service.status && (
                  <span className="mt-3 inline-block rounded-full bg-orange-50 px-3 py-1 text-xs font-semibold text-orange-700">
                    {service.status}
                  </span>
                )}
              </div>

              {/* Show a directional arrow to indicate navigation. */}
              <span
                className="mt-1 text-xl font-bold text-orange-600 transition-transform group-hover:translate-x-1"
                aria-hidden="true"
              >
                {"\u2192"}
              </span>
            </div>
          </Link>
        ))}
      </div>

      {/* Promote the official WhatsApp channel. */}
      <div className="rounded-2xl border border-green-100 bg-green-50 p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h3 className="font-bold text-gray-900">
              Get deals and updates on WhatsApp
            </h3>

            <p className="mt-1 text-sm text-gray-600">
              Follow our channel for updates, offers and announcements.
            </p>
          </div>

          {/* Open the official WhatsApp channel in a new tab. */}
          <a
            href="https://whatsapp.com/channel/0029Vb85NtuDDmFZb6nfv12h"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center rounded-lg bg-green-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-green-700"
          >
            Join our WhatsApp channel
          </a>
        </div>
      </div>

      {/* Keep the existing customer assistance section. */}
      <div className="rounded-2xl bg-white p-5 shadow-sm sm:p-6">
        <h3 className="text-lg font-bold text-gray-900">
          Need Help?
        </h3>

        <p className="mt-2 text-sm text-gray-600">
          Have questions or need assistance? We are here to help.
        </p>

        {/* Navigate customers to the existing contact page. */}
        <Link
          href="/contact"
          className="mt-4 inline-flex rounded-lg border border-orange-600 px-5 py-2.5 text-sm font-semibold text-orange-700 transition hover:bg-orange-50"
        >
          Contact Us
        </Link>
      </div>
    </section>
  );
}
