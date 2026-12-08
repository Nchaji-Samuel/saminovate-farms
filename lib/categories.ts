import { Category } from "@/lib/models/Category";

// Original SAMINOVATE storefront categories.
// Existing slugs are preserved so old product URLs remain compatible.
export const DEFAULT_CATEGORIES = [
  {
    slug: "phones-tablets",
    name: "Phones & Tablets",
    tagline: "THE REAL DEAL",
    emoji: "📱",
    color: "bg-orange-800",
  },
  {
    slug: "appliances",
    name: "Appliances",
    tagline: "RELIABLE",
    emoji: "🧊",
    color: "bg-slate-700",
  },
  {
    slug: "health-beauty",
    name: "Health & Beauty",
    tagline: "BEST CHOICE",
    emoji: "💄",
    color: "bg-rose-700",
  },
  {
    slug: "tvs-audio",
    name: "Televisions & Audio",
    tagline: "DISCOVER",
    emoji: "📺",
    color: "bg-indigo-800",
  },
  {
    slug: "computing",
    name: "Computing",
    tagline: "GEEK WORLD",
    emoji: "💻",
    color: "bg-sky-800",
  },
  {
    slug: "electronics",
    name: "Electronics",
    tagline: "PERFECT DEALS",
    emoji: "🔌",
    color: "bg-emerald-800",
  },
  {
    slug: "farm-groceries",
    name: "Farm & Groceries",
    tagline: "FRESH FROM THE FARM",
    emoji: "🌽",
    color: "bg-green-700",
  },
  {
    slug: "home-office",
    name: "Home & Office",
    tagline: "COMFORT",
    emoji: "🛋️",
    color: "bg-amber-800",
  },
  {
    slug: "fashion",
    name: "Fashion",
    tagline: "BE STYLISH",
    emoji: "👗",
    color: "bg-stone-700",
  },
  {
    slug: "kids-babies",
    name: "Kids & Babies",
    tagline: "FOR YOUR LITTLE ONES",
    emoji: "🧸",
    color: "bg-pink-700",
  },
  {
    slug: "sports-fitness",
    name: "Sports & Fitness",
    tagline: "STAY ACTIVE",
    emoji: "🏋️",
    color: "bg-teal-700",
  },
  {
    slug: "auto-mobiles",
    name: "Auto-Mobiles",
    tagline: "REDUCED PRICE",
    emoji: "🏍️",
    color: "bg-red-800",
  },
] as const;

// Insert missing original categories without overwriting admin changes.
export async function ensureDefaultCategories() {
  await Category.bulkWrite(
    DEFAULT_CATEGORIES.map((category, index) => ({
      updateOne: {
        filter: { slug: category.slug },
        update: {
          $setOnInsert: {
            ...category,
            type: "product",
            isActive: true,
            showOnHomepage: true,
            sortOrder: index + 1,
          },
        },
        upsert: true,
      },
    })),
    { ordered: false }
  );
}
