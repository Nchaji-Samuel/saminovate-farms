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
  color: string;
};

export const categories: Category[] = [
  { slug: "phones-tablets", name: "Phones & Tablets", tagline: "THE REAL DEAL", emoji: "📱", color: "bg-orange-800" },
  { slug: "appliances", name: "Appliances", tagline: "RELIABLE", emoji: "🧊", color: "bg-slate-700" },
  { slug: "health-beauty", name: "Health & Beauty", tagline: "BEST CHOICE", emoji: "💄", color: "bg-rose-700" },
  { slug: "tvs-audio", name: "Televisions & Audio", tagline: "DISCOVER", emoji: "📺", color: "bg-indigo-800" },
  { slug: "computing", name: "Computing", tagline: "GEEK WORLD", emoji: "💻", color: "bg-sky-800" },
  { slug: "electronics", name: "Electronics", tagline: "PERFECT DEALS", emoji: "🔌", color: "bg-emerald-800" },
  { slug: "farm-groceries", name: "Farm & Groceries", tagline: "FRESH FROM THE FARM", emoji: "🌽", color: "bg-green-700" },
  { slug: "home-office", name: "Home & Office", tagline: "COMFORT", emoji: "🛋️", color: "bg-amber-800" },
  { slug: "fashion", name: "Fashion", tagline: "BE STYLISH", emoji: "👗", color: "bg-stone-700" },
  { slug: "kids-babies", name: "Kids & Babies", tagline: "FOR YOUR LITTLE ONES", emoji: "🧸", color: "bg-pink-700" },
  { slug: "sports-fitness", name: "Sports & Fitness", tagline: "STAY ACTIVE", emoji: "🏋️", color: "bg-teal-700" },
  { slug: "auto-mobiles", name: "Auto-Mobiles", tagline: "REDUCED PRICE", emoji: "🏍️", color: "bg-red-800" },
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
  p(1, "Table-Top Blender 1.5 Litre 2-in-1", "appliances", "🥤", 178, 300, 3.9, 743, 9),
  p(2, "Glass Cleaner Spray 750ml", "home-office", "🧴", 19, 27, 4.1, 210, 2),
  p(3, "Electric Blender 2.0L with Grinder", "appliances", "🍹", 149, 493, 3.7, 5042, 10),
  p(4, "Men's Quartz Wrist Watch - Black", "fashion", "⌚", 30, 66, 3.4, 95, 6),
  p(5, "Farm Fresh Eggs - Crate of 30", "farm-groceries", "🥚", 62, 75, 4.7, 1280, 10),
  p(6, "Raw Shea Butter 500g", "health-beauty", "🧈", 45, 60, 4.3, 390, 8),
  p(7, "Smoked Catfish 1kg", "farm-groceries", "🐟", 85, 110, 4.5, 214, 3),
  p(8, "Roll-On Deodorant Invisible", "health-beauty", "🧴", 26, 31, 4.2, 223, 6),
];

export const topSelling: Product[] = [
  p(9, "Blender & Dry Grinder 2L 8500W", "appliances", "🥤", 185, 520, 3.8, 6024),
  p(10, "Table-Top Refrigerator 90L", "appliances", "🧊", 1088, 2200, 3.4, 3246),
  p(11, "Pocket 4G LTE Wi-Fi Router", "electronics", "📶", 146, 259, 3.5, 4343),
  p(12, "Steam Dry Iron 1000W", "appliances", "👔", 62, 200, 3.7, 593),
  p(13, "18-Inch Standing Fan 3-Speed", "appliances", "🌀", 135, 500, 3.8, 3847),
  p(14, '43" Smart Full HD LED TV', "tvs-audio", "📺", 1799, 3188, 4.0, 5013),
  p(15, "Grade A Guinea Fowl (Live)", "farm-groceries", "🐔", 120, 150, 4.5, 88),
  p(16, "Yam Tubers - Pack of 5", "farm-groceries", "🍠", 95, 120, 4.4, 301),
];

export const accessories: Product[] = [
  p(17, "Wireless Earbuds with Touch Display", "phones-tablets", "🎧", 28, 121, 3.4, 541),
  p(18, "Neckband Wireless Earphones", "phones-tablets", "🎧", 95, 150, 4.4, 96),
  p(19, "TWS Earbuds Pro with Charging Case", "phones-tablets", "🎧", 35, 128, 3.8, 346),
  p(20, "Bluetooth Selfie Stick Tripod + Light", "phones-tablets", "🤳", 34, 90, 3.4, 1044),
  p(21, "30000mAh Fast Charging Power Bank", "phones-tablets", "🔋", 175, 333, 3.9, 529),
  p(22, "Earbuds with Power Bank Case", "phones-tablets", "🎧", 37, 50, 3.4, 2103),
  p(23, "Shockproof Phone Case", "phones-tablets", "📱", 25, 40, 4.2, 180),
];

export const trendingFashion: Product[] = [
  p(24, "Men's 2-in-1 Short Sleeve Set - White", "fashion", "👕", 68, 102, 3.7, 267),
  p(25, "Unisex Printed T-Shirt - White", "fashion", "👕", 38, 70, 3.7, 196),
  p(26, "Men's Fashion Short Sleeve Set", "fashion", "👕", 58, 106, 3.7, 256),
  p(27, "Unisex T-Shirt - Black", "fashion", "👕", 35, 70, 3.3, 158),
  p(28, "Men's Waffle T-Shirt & Shorts - Black", "fashion", "👕", 64, 118, 3.6, 345),
  p(29, "Men's Printed T-Shirt - Black", "fashion", "👕", 68, 118, 3.7, 310),
];

export const featuredShoes: Product[] = [
  p(30, "Ladies Canvas High-Top Sneakers", "fashion", "👟", 89, 221, 4.1, 22),
  p(31, "Unisex Canvas Low-Top Sneakers", "fashion", "👟", 81, 134, 4.4, 39),
  p(32, "Women's Slingback Heels", "fashion", "👠", 113, 200, 4.0, 27),
  p(33, "Men's Leather Low-Top Sneakers", "fashion", "👞", 109, 238, 4.0, 260),
  p(34, "Women's Canvas Flats", "fashion", "🥿", 55, 154, 4.6, 5),
  p(35, "Unisex Canvas Skate Shoes - Red", "fashion", "👟", 77, 137, 3.8, 25),
];

export const moreProducts: Product[] = [
  p(36, "Laptop 15.6-inch 8GB RAM 256GB SSD", "computing", "💻", 2450, 3100, 4.2, 318),
  p(37, "Wireless Mouse 2.4GHz", "computing", "🖱️", 45, 80, 4.1, 920),
  p(38, "USB Flash Drive 64GB", "computing", "💾", 55, 90, 4.3, 1500),
  p(39, "Water-Resistant Laptop Backpack", "computing", "🎒", 120, 190, 4.4, 410),
  p(40, "Baby Walker with Music", "kids-babies", "🧸", 210, 320, 4.2, 77),
  p(41, "Kids Cartoon School Bag", "kids-babies", "🎒", 85, 140, 4.3, 132),
  p(42, "Baby Diapers Pack of 60", "kids-babies", "🍼", 140, 180, 4.6, 640),
  p(43, "Adjustable Dumbbell Set 20kg", "sports-fitness", "🏋️", 260, 380, 4.4, 156),
  p(44, "Non-Slip Yoga Mat", "sports-fitness", "🧘", 70, 120, 4.5, 289),
  p(45, "Speed Skipping Rope", "sports-fitness", "🏃", 18, 30, 4.0, 410),
  p(46, "Full Face Motorcycle Helmet", "auto-mobiles", "⛑️", 230, 340, 4.3, 98),
  p(47, "Car Phone Holder", "auto-mobiles", "🚗", 25, 45, 4.2, 770),
  p(48, "2.1 Bluetooth Sound Bar", "tvs-audio", "🔊", 420, 650, 4.1, 233),
  p(49, "Portable Bluetooth Speaker", "tvs-audio", "🔊", 95, 160, 4.2, 1180),
  p(50, "Wooden Office Chair", "home-office", "🪑", 380, 520, 4.0, 64),
  p(51, "Rechargeable LED Desk Lamp", "home-office", "💡", 48, 80, 4.3, 345),
  p(52, "Hair Dryer 2000W", "health-beauty", "💇", 110, 170, 4.1, 203),
  p(53, "Smart LED Bulbs Pack of 4", "electronics", "💡", 60, 95, 4.0, 512),
  p(54, "Rechargeable Torch Light", "electronics", "🔦", 42, 70, 4.2, 640),
  p(55, "Fresh Tomatoes Basket 5kg", "farm-groceries", "🍅", 65, 80, 4.5, 210),
  p(56, "Groundnut Oil 2L", "farm-groceries", "🫙", 85, 105, 4.4, 340),
  p(57, "Maize Flour 5kg", "farm-groceries", "🌽", 58, 70, 4.3, 190),
  p(58, "Android Phone 6.5-inch 128GB", "phones-tablets", "📱", 1250, 1700, 4.2, 720),
  p(59, "10-inch Tablet 64GB", "phones-tablets", "📱", 980, 1350, 4.0, 310),
];

export const allProducts: Product[] = [
  ...flashSales,
  ...topSelling,
  ...accessories,
  ...trendingFashion,
  ...featuredShoes,
  ...moreProducts,
];