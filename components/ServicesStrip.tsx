
import Link from "next/link";

const services = [
  {
    title: "Help center",
    text: "Answers and support",
    href: "/help",
    emoji: "💬",
  },
  {
    title: "Delivery information",
    text: "Areas, fees and times",
    href: "/delivery",
    emoji: "🚚",
  },
  {
    title: "Returns & refunds",
    text: "Our returns policy",
    href: "/returns",
    emoji: "↩️",
  },
  {
    title: "Contact us",
    text: "We are happy to help",
    href: "/contact",
    emoji: "☎️",
  },
];

export default function ServicesStrip() {
  return (
    <section aria-labelledby="services" className="min-w-0">
      <h2
        id="services"
        className="mb-3 text-lg font-bold sm:text-xl"
      >
        Explore our Quality Services
      </h2>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
        {services.map((service) => (
          <Link
            key={service.title}
            href={service.href}
            className="flex min-w-0 items-center gap-3 rounded-xl bg-white p-3 shadow-sm transition hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-600 focus-visible:ring-offset-2 sm:p-4"
          >
            <span
              aria-hidden="true"
              className="shrink-0 text-3xl sm:text-4xl"
            >
              {service.emoji}
            </span>

            <span className="min-w-0">
              <span className="block break-words text-sm font-semibold sm:text-base">
                {service.title}
              </span>

              <span className="mt-1 block break-words text-xs text-gray-600 sm:text-sm">
                {service.text}
              </span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
