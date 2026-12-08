// Import Next.js request and response utilities.
import { NextRequest, NextResponse } from "next/server";

// Import database, authentication, security and rate-limiting utilities.
import { connectDB } from "@/lib/db";
import { getAdminUser } from "@/lib/admin";
import { isSameOrigin } from "@/lib/security";
import { rateLimit } from "@/lib/rateLimit";
import { HomepageSettings } from "@/lib/models/HomepageSettings";

// Define every category image key accepted by the homepage settings API.
const CATEGORY_KEYS = [
  "phones-tablets",
  "appliances",
  "health-beauty",
  "tvs-audio",
  "computing",
  "electronics",
  "farm-groceries",
  "home-office",
  "fashion",
  "kids-babies",
  "sports-fitness",
  "auto-mobiles",
  "data-airtime",

  // Accept the four network images displayed on the Data Bundles page.
  "data-mtn",
  "data-telecel",
  "data-airteltigo-ishare",
  "data-airteltigo-bigtime",
] as const;

// Define the accepted promotional image keys.
const PROMO_KEYS = [
  "flash-deals",
  "farm-fresh",
  "delivery-info",
  "call-to-order",
  "returns",
  "gift-ideas",
] as const;

// Define the accepted hero carousel image keys.
const HERO_KEYS = [
  "hero-1",
  "hero-2",
  "hero-3",
  "hero-4",
] as const;

// Describe the structure of an image received from the admin dashboard.
type HomepageImageInput = {
  key: string;
  imageUrl: string;
  publicId: string;
  alt: string;
};

// Validate image data and confirm that its key is allowed.
function isValidImage(
  value: unknown,
  allowedKeys: readonly string[]
): value is HomepageImageInput {
  // Reject missing values and non-object values.
  if (!value || typeof value !== "object") {
    return false;
  }

  // Safely inspect the submitted image properties.
  const image = value as Record<string, unknown>;

  // Validate all required image properties.
  return (
    typeof image.key === "string" &&
    allowedKeys.includes(image.key) &&
    typeof image.imageUrl === "string" &&
    image.imageUrl.startsWith("https://") &&
    typeof image.publicId === "string" &&
    image.publicId.startsWith("my-store/homepage/") &&
    typeof image.alt === "string" &&
    image.alt.length <= 200
  );
}

// Return the current homepage image settings to an authenticated administrator.
export async function GET() {
  try {
    // Require administrator access.
    const admin = await getAdminUser();

    if (!admin) {
      return NextResponse.json(
        {
          success: false,
          message: "Administrator access required.",
        },
        { status: 403 }
      );
    }

    // Connect to the database and retrieve the homepage settings.
    await connectDB();

    const settings = await HomepageSettings.findById("homepage").lean();

    // Return the existing image collections without caching.
    return NextResponse.json(
      {
        success: true,
        settings: {
          promoTiles: settings?.promoTiles ?? [],
          heroSlides: settings?.heroSlides ?? [],
          categoryImages: settings?.categoryImages ?? [],
        },
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    // Record unexpected errors for server-side troubleshooting.
    console.error("Homepage settings fetch error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to load homepage settings.",
      },
      { status: 500 }
    );
  }
}

// Save homepage image settings submitted by an authenticated administrator.
export async function PUT(request: NextRequest) {
  try {
    // Reject requests that do not originate from this website.
    if (!isSameOrigin(request)) {
      return NextResponse.json(
        { success: false, message: "Invalid request origin." },
        { status: 403 }
      );
    }

    // Require administrator access.
    const admin = await getAdminUser();

    if (!admin) {
      return NextResponse.json(
        {
          success: false,
          message: "Administrator access required.",
        },
        { status: 403 }
      );
    }

    // Limit repeated homepage settings requests.
    const limit = rateLimit(
      `admin-homepage-settings:${admin.id}`,
      20,
      60_000
    );

    if (!limit.ok) {
      return NextResponse.json(
        {
          success: false,
          message: "Too many requests. Please try again later.",
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(limit.retryAfter),
          },
        }
      );
    }

    // Read and validate the submitted request body.
    const body: unknown = await request.json();

    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { success: false, message: "Invalid settings data." },
        { status: 400 }
      );
    }

    const data = body as Record<string, unknown>;

    // Confirm that all image collections are arrays within their allowed limits.
    if (
      !Array.isArray(data.promoTiles) ||
      !Array.isArray(data.heroSlides) ||
      !Array.isArray(data.categoryImages) ||
      data.promoTiles.length > PROMO_KEYS.length ||
      data.heroSlides.length > HERO_KEYS.length ||
      data.categoryImages.length > CATEGORY_KEYS.length
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid homepage image lists." },
        { status: 400 }
      );
    }

    // Track image keys to prevent duplicate entries.
    const seenPromoKeys = new Set<string>();
    const seenHeroKeys = new Set<string>();
    const seenCategoryKeys = new Set<string>();

    // Validate promotional images.
    for (const image of data.promoTiles) {
      if (
        !isValidImage(image, PROMO_KEYS) ||
        seenPromoKeys.has(image.key)
      ) {
        return NextResponse.json(
          { success: false, message: "Invalid promotional tile image." },
          { status: 400 }
        );
      }

      seenPromoKeys.add(image.key);
    }

    // Validate hero carousel images.
    for (const image of data.heroSlides) {
      if (
        !isValidImage(image, HERO_KEYS) ||
        seenHeroKeys.has(image.key)
      ) {
        return NextResponse.json(
          { success: false, message: "Invalid hero slide image." },
          { status: 400 }
        );
      }

      seenHeroKeys.add(image.key);
    }

    // Validate category images, including all Data Bundles network images.
    for (const image of data.categoryImages) {
      if (
        !isValidImage(image, CATEGORY_KEYS) ||
        seenCategoryKeys.has(image.key)
      ) {
        return NextResponse.json(
          { success: false, message: "Invalid category image." },
          { status: 400 }
        );
      }

      seenCategoryKeys.add(image.key);
    }

    // Connect to MongoDB before saving the validated settings.
    await connectDB();

    // Preserve category images omitted from this request.
    const existingSettings = await HomepageSettings.findById(
      "homepage"
    ).lean();

    const categoryImagesByKey = new Map<string, HomepageImageInput>();

    for (const image of existingSettings?.categoryImages ?? []) {
      categoryImagesByKey.set(image.key, image);
    }

    for (const image of data.categoryImages as HomepageImageInput[]) {
      categoryImagesByKey.set(image.key, image);
    }

    const mergedCategoryImages = Array.from(categoryImagesByKey.values());

    // Save all image collections without removing omitted category images.
    const settings = await HomepageSettings.findByIdAndUpdate(
      "homepage",
      {
        $set: {
          promoTiles: data.promoTiles,
          heroSlides: data.heroSlides,
          categoryImages: mergedCategoryImages,
        },
      },
      {
        new: true,
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      }
    ).lean();

    // Return the updated settings to the administrator.
    return NextResponse.json(
      {
        success: true,
        message: "Homepage settings saved successfully.",
        settings: {
          promoTiles: settings?.promoTiles ?? [],
          heroSlides: settings?.heroSlides ?? [],
          categoryImages: settings?.categoryImages ?? [],
        },
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    // Record unexpected errors for server-side troubleshooting.
    console.error("Homepage settings save error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to save homepage settings.",
      },
      { status: 500 }
    );
  }
}
