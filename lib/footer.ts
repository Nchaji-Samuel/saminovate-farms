import { unstable_cache } from "next/cache";
import { connectDB } from "@/lib/db";
import { FooterSettings } from "@/lib/models/FooterSettings";

export type FooterLink = {
  label: string;
  href: string;
};

export type FooterColumn = {
  title: string;
  links: FooterLink[];
};

export type FooterData = {
  storeName: string;
  storeDescription: string;
  phone: string;
  email: string;
  columns: FooterColumn[];
};

const fallbackColumns: FooterColumn[] = [
  {
    title: "Customer care",
    links: [
      { label: "Help center", href: "/help" },
      { label: "Delivery information", href: "/delivery" },
      { label: "Returns & refunds", href: "/returns" },
      { label: "Contact us", href: "/contact" },
      { label: "FAQs", href: "/faqs" },
    ],
  },
  {
    title: "Saminovate Farms",
    links: [
      { label: "About us", href: "/about" },
      { label: "Privacy policy", href: "/privacy" },
      { label: "Terms of service", href: "/terms" },
    ],
  },
  {
    title: "Shop",
    links: [
      { label: "Farm & Groceries", href: "/category/farm-groceries" },
      { label: "Fashion", href: "/category/fashion" },
      { label: "Appliances", href: "/category/appliances" },
      { label: "Phones & Tablets", href: "/category/phones-tablets" },
    ],
  },
];

const FALLBACK: FooterData = {
  storeName: "Saminovate Farms",
  storeDescription:
    "Farm fresh produce and everyday essentials, delivered across Ghana.",
  phone: "+233554779704",
  email: "Samuelnchaji@gmail.com",
  columns: fallbackColumns,
};

async function fetchFooterSettings(): Promise<FooterData> {
  try {
    await connectDB();

    const settings = await FooterSettings.findById("footer").lean();

    if (!settings) {
      return FALLBACK;
    }

    return {
      storeName: settings.storeName || FALLBACK.storeName,
      storeDescription:
        settings.storeDescription || FALLBACK.storeDescription,
      phone: settings.phone || FALLBACK.phone,
      email: settings.email || FALLBACK.email,
      columns:
        Array.isArray(settings.columns) && settings.columns.length > 0
          ? settings.columns
          : FALLBACK.columns,
    };
  } catch (error) {
    // Never let a database issue take the footer down; fall back to
    // the static defaults so the site still renders correctly.
    console.error("Footer settings load error:", error);
    return FALLBACK;
  }
}

// Cached for 60 seconds so most pages can remain statically generated.
// The admin save route explicitly revalidates this tag, so edits made
// in the admin panel still appear immediately rather than waiting
// for the cache window to expire.
export const getFooterSettings = unstable_cache(
  fetchFooterSettings,
  ["footer-settings"],
  { revalidate: 60, tags: ["footer-settings"] }
);