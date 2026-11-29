import Link from "next/link";
import InfoPage from "@/components/InfoPage";

const topics = [
  ["Delivery information", "/delivery", "Areas, fees and delivery times"],
  ["Returns & refunds", "/returns", "What you can return and how"],
  ["FAQs", "/faqs", "Quick answers to common questions"],
  ["Contact us", "/contact", "Call or email our team"],
  ["Privacy policy", "/privacy", "How we handle your information"],
  ["Terms of service", "/terms", "The rules for using our site"],
];

export default function HelpPage() {
  return (
    <InfoPage title="Help center" intro="How can we help you today?">
      <ul className="grid list-none gap-3 !pl-0 sm:grid-cols-2">
        {topics.map(([title, href, text]) => (
          <li key={href}>
            <Link
              href={href}
              className="block rounded-lg border border-gray-200 p-4 !no-underline hover:border-green-600"
            >
              <span className="block font-semibold text-gray-900">{title}</span>
              <span className="block text-sm text-gray-600">{text}</span>
            </Link>
          </li>
        ))}
      </ul>
    </InfoPage>
  );
}