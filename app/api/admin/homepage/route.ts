
import { NextRequest, NextResponse } from "next/server";

import { connectDB } from "@/lib/db";
import { getAdminUser } from "@/lib/admin";
import { isSameOrigin } from "@/lib/security";
import { rateLimit } from "@/lib/rateLimit";
import { HomepageSettings } from "@/lib/models/HomepageSettings";

const PROMO_KEYS = [
  "flash-deals",
  "farm-fresh",
  "delivery-info",
  "call-to-order",
  "returns",
  "gift-ideas",
] as const;

const HERO_KEYS = [
  "hero-1",
  "hero-2",
  "hero-3",
  "hero-4",
] as const;

type HomepageImageInput = {
  key: string;
  imageUrl: string;
  publicId: string;
  alt: string;
};

function isValidImage(
  value: unknown,
  allowedKeys: readonly string[]
): value is HomepageImageInput {
  if (!value || typeof value !== "object") {
    return false;
  }

  const image = value as Record<string, unknown>;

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

export async function GET() {
  try {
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

    await connectDB();

    const settings = await HomepageSettings.findById("homepage").lean();

    return NextResponse.json(
      {
        success: true,
        settings: {
          promoTiles: settings?.promoTiles ?? [],
          heroSlides: settings?.heroSlides ?? [],
        },
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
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

export async function PUT(request: NextRequest) {
  try {
    if (!isSameOrigin(request)) {
      return NextResponse.json(
        { success: false, message: "Invalid request origin." },
        { status: 403 }
      );
    }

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

    const body: unknown = await request.json();

    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { success: false, message: "Invalid settings data." },
        { status: 400 }
      );
    }

    const data = body as Record<string, unknown>;

    if (
      !Array.isArray(data.promoTiles) ||
      !Array.isArray(data.heroSlides) ||
      data.promoTiles.length > PROMO_KEYS.length ||
      data.heroSlides.length > HERO_KEYS.length
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid homepage image lists." },
        { status: 400 }
      );
    }

    const seenPromoKeys = new Set<string>();
    const seenHeroKeys = new Set<string>();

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

    await connectDB();

    const settings = await HomepageSettings.findByIdAndUpdate(
      "homepage",
      {
        $set: {
          promoTiles: data.promoTiles,
          heroSlides: data.heroSlides,
        },
      },
      {
        new: true,
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      }
    ).lean();

    return NextResponse.json(
      {
        success: true,
        message: "Homepage settings saved successfully.",
        settings: {
          promoTiles: settings?.promoTiles ?? [],
          heroSlides: settings?.heroSlides ?? [],
        },
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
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
