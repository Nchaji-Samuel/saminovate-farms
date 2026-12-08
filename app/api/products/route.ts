import { connection, NextRequest, NextResponse } from "next/server";

import { connectDB } from "@/lib/db";
import { Product } from "@/lib/models/Product";

// Escape special regular-expression characters in user search text.
function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

type LeanProduct = {
  id: number;
  name: string;
  description?: string;
  category: string;
  price: number;
  oldPrice?: number | null;
  rating?: number;
  reviews?: number;
  stock?: number;
  emoji?: string;
  deliveryRegions?: string[];
  deliveryDistricts?: unknown[];
  images?: {
    url: string;
    alt?: string | null;
    position?: number;
  }[];
};

function serializeProduct(product: LeanProduct) {
  return {
    id: product.id,
    name: product.name,
    description: product.description,
    category: product.category,
    price: product.price,
    oldPrice: product.oldPrice ?? undefined,
    rating: product.rating,
    reviews: product.reviews,
    stock: product.stock,
    emoji: product.emoji,

    // Product delivery coverage.
    // Missing district configuration remains compatible
    // with older products.
    deliveryRegions: product.deliveryRegions ?? [],
    deliveryDistricts: product.deliveryDistricts ?? [],

    images: (product.images ?? [])
      .slice()
      .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
      .map((image) => ({
        url: image.url,
        alt: image.alt ?? undefined,
        position: image.position,
      })),
  };
}

const SELECT_FIELDS =
  "id name description category price oldPrice rating reviews stock emoji images deliveryRegions deliveryDistricts";

export async function GET(request: NextRequest) {
  // Keep Next.js prerendering signals outside the error handler.
  await connection();

  try {
    const searchParams = request.nextUrl.searchParams;
    const idsParam = searchParams.get("ids");
    const searchParam = searchParams.get("search")?.trim();

    if (!idsParam && !searchParam) {
      return NextResponse.json(
        { success: false, error: "Product IDs or a search term are required." },
        { status: 400 }
      );
    }

    await connectDB();

    // Lookup by explicit product IDs (used by cart, checkout, recently viewed).
    if (idsParam) {
      const ids = idsParam.split(",").map((value) => Number(value));

      if (
        ids.length === 0 ||
        ids.length > 50 ||
        ids.some((id) => !Number.isSafeInteger(id) || id < 1) ||
        new Set(ids).size !== ids.length
      ) {
        return NextResponse.json(
          { success: false, error: "Invalid product IDs." },
          { status: 400 }
        );
      }

      const products = await Product.find({
        id: { $in: ids },
        status: "active",
      })
        .select(SELECT_FIELDS)
        .sort({ id: 1 })
        .lean();

      return NextResponse.json(
        {
          success: true,
          products: products.map((product) => serializeProduct(product)),
        },
        {
          headers: {
            "Cache-Control": "no-store",
          },
        }
      );
    }

    // Live search by name/category text (used by the storefront search page).
    const search = (searchParam ?? "").slice(0, 100);

    if (search.length === 0) {
      return NextResponse.json(
        { success: false, error: "Enter a search term." },
        { status: 400 }
      );
    }

    const safeSearch = escapeRegex(search);

    const limit = Math.max(
      1,
      Math.min(50, Number(searchParams.get("limit")) || 24)
    );

    const products = await Product.find({
      status: "active",
      $or: [
        { name: { $regex: safeSearch, $options: "i" } },
        { category: { $regex: safeSearch, $options: "i" } },
      ],
    })
      .select(SELECT_FIELDS)
      .sort({ name: 1 })
      .limit(limit)
      .lean();

    return NextResponse.json(
      {
        success: true,
        products: products.map((product) => serializeProduct(product)),
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error(
      "Public product lookup error:",
      error instanceof Error ? error.message : "Unknown error"
    );

    return NextResponse.json(
      { success: false, error: "Unable to retrieve products." },
      { status: 500 }
    );
  }
}