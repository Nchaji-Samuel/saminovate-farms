// DEMO DATA ONLY. Replaced by database records in the products phase.

export type ProductImage = {
  url: string;
  alt?: string;
  source?: "cloudinary" | "external" | "local";
  publicId?: string;
  position?: number;
};

export type Product = {
  id: number;
  name: string;
  price: number;
  oldPrice?: number;
  rating?: number;
  reviews?: number;
  stock?: number;
  category: string;
  emoji: string;
  images?: ProductImage[];
};

export type Category = {
  slug: string;
  name: string;
  tagline: string;
  emoji: string;
  imageUrl?: string;
  color: string;
};

export const categories: Category[] = [
  { slug: "phones-tablets", name: "Phones & Tablets", tagline: "THE REAL DEAL", emoji: "\u{1F4F1}", color: "bg-orange-800" },
  { slug: "appliances", name: "Appliances", tagline: "RELIABLE", emoji: "\u{1F50C}", color: "bg-slate-700" },
  { slug: "health-beauty", name: "Health & Beauty", tagline: "BEST CHOICE", emoji: "\u{1F484}", color: "bg-rose-700" },
  { slug: "tvs-audio", name: "Televisions & Audio", tagline: "DISCOVER", emoji: "\u{1F4FA}", color: "bg-indigo-800" },
  { slug: "computing", name: "Computing", tagline: "GEEK WORLD", emoji: "\u{1F4BB}", color: "bg-sky-800" },
  { slug: "electronics", name: "Electronics", tagline: "PERFECT DEALS", emoji: "\u{1F50C}", color: "bg-emerald-800" },
  { slug: "farm-groceries", name: "Farm & Groceries", tagline: "FRESH FROM THE FARM", emoji: "\u{1F33E}", color: "bg-green-700" },
  { slug: "home-office", name: "Home & Office", tagline: "COMFORT", emoji: "\u{1F6CB}\u{FE0F}", color: "bg-amber-800" },
  { slug: "fashion", name: "Fashion", tagline: "BE STYLISH", emoji: "\u{1F457}", color: "bg-stone-700" },
  { slug: "kids-babies", name: "Kids & Babies", tagline: "FOR YOUR LITTLE ONES", emoji: "\u{1F9F8}", color: "bg-pink-700" },
  { slug: "sports-fitness", name: "Sports & Fitness", tagline: "STAY ACTIVE", emoji: "\u{1F3CB}\u{FE0F}", color: "bg-teal-700" },
  { slug: "auto-mobiles", name: "Auto-Mobiles", tagline: "REDUCED PRICE", emoji: "\u{1F697}", color: "bg-red-800" },
];

const p = (
  id: number,
  name: string,
  category: string,
  emoji: string,
  price: number,
  oldPrice?: number,
  rating?: number,
  reviews?: number,
  stock?: number
): Product => ({ id, name, category, emoji, price, oldPrice, rating, reviews, stock });

export const flashSales: Product[] = [
  p(1, "Table-Top Blender 1.5 Litre 2-in-1", "appliances", "\u{1F963}", 178, 300, 3.9, 743, 9),
  p(2, "Glass Cleaner Spray 750ml", "home-office", "\u{1F9F4}", 19, 27, 4.1, 210, 2),
  p(3, "Electric Blender 2.0L with Grinder", "appliances", "\u{1F963}", 149, 493, 3.7, 5042, 10),
  p(4, "Men's Quartz Wrist Watch - Black", "fashion", "\u{231A}", 30, 66, 3.4, 95, 6),
  p(5, "Farm Fresh Eggs - Crate of 30", "farm-groceries", "\u{1F95A}", 62, 75, 4.7, 1280, 10),
  p(6, "Raw Shea Butter 500g", "health-beauty", "\u{1F9C8}", 45, 60, 4.3, 390, 8),
  p(7, "Smoked Catfish 1kg", "farm-groceries", "\u{1F41F}", 85, 110, 4.5, 214, 3),
  p(8, "Roll-On Deodorant Invisible", "health-beauty", "\u{1F9F4}", 26, 31, 4.2, 223, 6),
];

export const topSelling: Product[] = [
  p(9, "Blender & Dry Grinder 2L 8500W", "appliances", "\u{1F963}", 185, 520, 3.8, 6024),
  p(10, "Table-Top Refrigerator 90L", "appliances", "\u{1F9CA}", 1088, 2200, 3.4, 3246),
  p(11, "Pocket 4G LTE Wi-Fi Router", "electronics", "\u{1F4F6}", 146, 259, 3.5, 4343),
  p(12, "Steam Dry Iron 1000W", "appliances", "\u{1F455}", 62, 200, 3.7, 593),
  p(13, "18-Inch Standing Fan 3-Speed", "appliances", "\u{1F32C}", 135, 500, 3.8, 3847),
  p(14, '43" Smart Full HD LED TV', "tvs-audio", "\u{1F4FA}", 1799, 3188, 4.0, 5013),
  p(15, "Grade A Guinea Fowl (Live)", "farm-groceries", "\u{1F413}", 120, 150, 4.5, 88),
  p(16, "Yam Tubers - Pack of 5", "farm-groceries", "\u{1F360}", 95, 120, 4.4, 301),
];

export const accessories: Product[] = [
  p(17, "Wireless Earbuds with Touch Display", "phones-tablets", "\u{1F3A7}", 28, 121, 3.4, 541),
  p(18, "Neckband Wireless Earphones", "phones-tablets", "\u{1F3A7}", 95, 150, 4.4, 96),
  p(19, "TWS Earbuds Pro with Charging Case", "phones-tablets", "\u{1F3A7}", 35, 128, 3.8, 346),
  p(20, "Bluetooth Selfie Stick Tripod + Light", "phones-tablets", "\u{1F933}", 34, 90, 3.4, 1044),
  p(21, "30000mAh Fast Charging Power Bank", "phones-tablets", "\u{1F50B}", 175, 333, 3.9, 529),
  p(22, "Earbuds with Power Bank Case", "phones-tablets", "\u{1F3A7}", 37, 50, 3.4, 2103),
  p(23, "Shockproof Phone Case", "phones-tablets", "\u{1F4F1}", 25, 40, 4.2, 180),
];

export const trendingFashion: Product[] = [
  p(24, "Men's 2-in-1 Short Sleeve Set - White", "fashion", "\u{1F455}", 68, 102, 3.7, 267),
  p(25, "Unisex Printed T-Shirt - White", "fashion", "\u{1F455}", 38, 70, 3.7, 196),
  p(26, "Men's Fashion Short Sleeve Set", "fashion", "\u{1F455}", 58, 106, 3.7, 256),
  p(27, "Unisex T-Shirt - Black", "fashion", "\u{1F455}", 35, 70, 3.3, 158),
  p(28, "Men's Waffle T-Shirt & Shorts - Black", "fashion", "\u{1F455}", 64, 118, 3.6, 345),
  p(29, "Men's Printed T-Shirt - Black", "fashion", "\u{1F455}", 68, 118, 3.7, 310),
];

export const featuredShoes: Product[] = [
  p(30, "Ladies Canvas High-Top Sneakers", "fashion", "\u{1F45F}", 89, 221, 4.1, 22),
  p(31, "Unisex Canvas Low-Top Sneakers", "fashion", "\u{1F45F}", 81, 134, 4.4, 39),
  p(32, "Women's Slingback Heels", "fashion", "\u{1F460}", 113, 200, 4.0, 27),
  p(33, "Men's Leather Low-Top Sneakers", "fashion", "\u{1F45E}", 109, 238, 4.0, 260),
  p(34, "Women's Canvas Flats", "fashion", "\u{1F97F}", 55, 154, 4.6, 5),
  p(35, "Unisex Canvas Skate Shoes - Red", "fashion", "\u{1F45F}", 77, 137, 3.8, 25),
];

export const moreProducts: Product[] = [
  p(36, "Laptop 15.6-inch 8GB RAM 256GB SSD", "computing", "\u{1F4BB}", 2450, 3100, 4.2, 318),
  p(37, "Wireless Mouse 2.4GHz", "computing", "\u{1F5B1}\u{FE0F}", 45, 80, 4.1, 920),
  p(38, "USB Flash Drive 64GB", "computing", "\u{1F4BE}", 55, 90, 4.3, 1500),
  p(39, "Water-Resistant Laptop Backpack", "computing", "\u{1F392}", 120, 190, 4.4, 410),
  p(40, "Baby Walker with Music", "kids-babies", "\u{1F9F8}", 210, 320, 4.2, 77),
  p(41, "Kids Cartoon School Bag", "kids-babies", "\u{1F392}", 85, 140, 4.3, 132),
  p(42, "Baby Diapers Pack of 60", "kids-babies", "\u{1F9F7}", 140, 180, 4.6, 640),
  p(43, "Adjustable Dumbbell Set 20kg", "sports-fitness", "\u{1F3CB}\u{FE0F}", 260, 380, 4.4, 156),
  p(44, "Non-Slip Yoga Mat", "sports-fitness", "\u{1F9D8}", 70, 120, 4.5, 289),
  p(45, "Speed Skipping Rope", "sports-fitness", "\u{1FAA2}", 18, 30, 4.0, 410),
  p(46, "Full Face Motorcycle Helmet", "auto-mobiles", "\u{1FA96}", 230, 340, 4.3, 98),
  p(47, "Car Phone Holder", "auto-mobiles", "\u{1F697}", 25, 45, 4.2, 770),
  p(48, "2.1 Bluetooth Sound Bar", "tvs-audio", "\u{1F50A}", 420, 650, 4.1, 233),
  p(49, "Portable Bluetooth Speaker", "tvs-audio", "\u{1F50A}", 95, 160, 4.2, 1180),
  p(50, "Wooden Office Chair", "home-office", "\u{1FA91}", 380, 520, 4.0, 64),
  p(51, "Rechargeable LED Desk Lamp", "home-office", "\u{1F4A1}", 48, 80, 4.3, 345),
  p(52, "Hair Dryer 2000W", "health-beauty", "\u{1F4A8}", 110, 170, 4.1, 203),
  p(53, "Smart LED Bulbs Pack of 4", "electronics", "\u{1F4A1}", 60, 95, 4.0, 512),
  p(54, "Rechargeable Torch Light", "electronics", "\u{1F526}", 42, 70, 4.2, 640),
  p(55, "Fresh Tomatoes Basket 5kg", "farm-groceries", "\u{1F345}", 65, 80, 4.5, 210),
  p(56, "Groundnut Oil 2L", "farm-groceries", "\u{1FAD9}", 85, 105, 4.4, 340),
  p(57, "Maize Flour 5kg", "farm-groceries", "\u{1F33D}", 58, 70, 4.3, 190),
  p(58, "Android Phone 6.5-inch 128GB", "phones-tablets", "\u{1F4F1}", 1250, 1700, 4.2, 720),
  p(59, "10-inch Tablet 64GB", "phones-tablets", "\u{1F4F1}", 980, 1350, 4.0, 310),
];

export const allProducts: Product[] = [
  ...flashSales,
  ...topSelling,
  ...accessories,
  ...trendingFashion,
  ...featuredShoes,
  ...moreProducts,
];
