import type { Product } from "./products";
import { SITE } from "./site";

export type ProductDetails = {
  brand: string;
  description: string;
  keyFeatures: string[];
  inBox: string[];
  specs: [string, string][];
  returnable: boolean;
};

// When you add photos for a product, list how many here.
// Example: 15: 3 means public/images/products/15.jpg, 15-2.jpg and 15-3.jpg exist.
export const PRODUCT_IMAGES: Record<number, number> = {};

export function imageUrls(id: number): string[] {
  const count = PRODUCT_IMAGES[id] ?? 0;
  return Array.from({ length: count }, (_, i) =>
    i === 0 ? `/images/products/${id}.jpg` : `/images/products/${id}-${i + 1}.jpg`
  );
}

type Template = { weight: number; intro: string; features: string[] };

const templates: Record<string, Template> = {
  "phones-tablets": {
    weight: 0.4,
    intro: "Made for everyday calls, messages, music and apps.",
    features: ["Designed for daily use", "Quality checked before dispatch", "Simple to set up", "Includes the items listed in the box"],
  },
  appliances: {
    weight: 3.5,
    intro: "A practical appliance for the home kitchen and living space.",
    features: ["Built for everyday home use", "Easy to clean and maintain", "Quality checked before dispatch", "Includes the items listed in the box"],
  },
  "tvs-audio": {
    weight: 4,
    intro: "Clear picture and sound for movies, music and sport.",
    features: ["Suitable for living rooms and bedrooms", "Easy connection to common devices", "Quality checked before dispatch", "Includes the items listed in the box"],
  },
  computing: {
    weight: 1.5,
    intro: "Reliable equipment for work, study and everyday computing.",
    features: ["Suited to study and office tasks", "Quality checked before dispatch", "Simple to set up", "Includes the items listed in the box"],
  },
  electronics: {
    weight: 0.6,
    intro: "Useful electronics for the home and on the go.",
    features: ["Practical for everyday use", "Quality checked before dispatch", "Simple to use", "Includes the items listed in the box"],
  },
  "farm-groceries": {
    weight: 2,
    intro: "Fresh farm produce and pantry staples.",
    features: ["Packed fresh before dispatch", "Sourced from trusted farms", "Perishable: please receive and store promptly", "Check the delivery day before you order"],
  },
  "home-office": {
    weight: 2,
    intro: "Comfort and organisation for your home or workspace.",
    features: ["Made for everyday use", "Quality checked before dispatch", "Easy to place and use", "Includes the items listed in the box"],
  },
  fashion: {
    weight: 0.5,
    intro: "Stylish, comfortable fashion for everyday wear.",
    features: ["Comfortable for everyday wear", "Quality checked before dispatch", "Check the size details before ordering", "Includes the items listed in the box"],
  },
  "kids-babies": {
    weight: 0.8,
    intro: "Useful items for babies and children.",
    features: ["Made for daily family use", "Quality checked before dispatch", "Always supervise young children", "Includes the items listed in the box"],
  },
  "sports-fitness": {
    weight: 1.5,
    intro: "Equipment to help you stay active.",
    features: ["Suitable for home workouts", "Quality checked before dispatch", "Follow safe training practice", "Includes the items listed in the box"],
  },
  "auto-mobiles": {
    weight: 1.2,
    intro: "Practical accessories for riders and drivers.",
    features: ["Made for everyday travel", "Quality checked before dispatch", "Check fit before ordering", "Includes the items listed in the box"],
  },
  "health-beauty": {
    weight: 0.4,
    intro: "Personal care essentials for daily routines.",
    features: ["Made for everyday personal care", "Quality checked before dispatch", "Read the label before use", "Includes the items listed in the box"],
  },
};

const fallback: Template = {
  weight: 1,
  intro: "A quality product for everyday use.",
  features: ["Quality checked before dispatch", "Includes the items listed in the box"],
};

export function getProductDetails(product: Product): ProductDetails {
  const t = templates[product.category] ?? fallback;
  const sku = `SF-${product.category.slice(0, 3).toUpperCase()}-${String(product.id).padStart(4, "0")}`;

  return {
    brand: product.category === "farm-groceries" ? SITE.name : "Generic",
    description: `${product.name}. ${t.intro} Order from ${SITE.name} and have it delivered across Ghana.`,
    keyFeatures: t.features,
    inBox: [product.name],
    specs: [
      ["SKU", sku],
      ["Weight (kg)", String(t.weight)],
      ["Colour", "N/A"],
      ["Shop type", SITE.name],
    ],
    returnable: product.category !== "farm-groceries",
  };
}

// Demo only: spreads the average rating into 5 to 1 star counts.
export function ratingBreakdown(rating: number, total: number) {
  const stars = [5, 4, 3, 2, 1];
  const weights = stars.map((s) => Math.exp(-Math.pow(s - rating, 2) / 1.2));
  const sum = weights.reduce((a, b) => a + b, 0);
  return stars.map((star, i) => ({
    star,
    count: Math.round((weights[i] / sum) * total),
  }));
}