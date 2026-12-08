
import { connection, NextRequest, NextResponse } from "next/server";

import { connectDB } from "@/lib/db";
import { getAdminUser } from "@/lib/admin";
import { Product } from "@/lib/models/Product";
import { clientIp } from "@/lib/security";
import { rateLimit } from "@/lib/rateLimit";

const MAX_SEARCH_LENGTH = 100;
const MAX_CATEGORY_LENGTH = 80;
const MAX_PAGE = 10_000;
const MAX_LIMIT = 100;

const CACHE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate",
  Pragma: "no-cache",
  Expires: "0",
};

function jsonResponse(
  body: Record<string, unknown>,
  status = 200
) {
  return NextResponse.json(body, {
    status,
    headers: CACHE_HEADERS,
  });
}

// Escape special regular-expression characters in search text.
function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function parsePositiveInteger(
  value: string | null,
  fallback: number,
  maximum: number
): number | null {
  if (value === null || value.trim() === "") {
    return fallback;
  }

  if (!/^\d+$/.test(value)) {
    return null;
  }

  const parsed = Number(value);

  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    return null;
  }

  return Math.min(parsed, maximum);
}

export async function GET(request: NextRequest) {
  // Allow request-specific authentication during production rendering.
  await connection();

  try {
    const admin = await getAdminUser();

    if (!admin) {
      return jsonResponse(
        {
          success: false,
          message: "Administrator access required.",
        },
        403
      );
    }

    const ip = clientIp(request);

    const rate = rateLimit(
      `admin-products:${admin.id}:${ip}`,
      120,
      60_000
    );

    if (!rate.ok) {
      return NextResponse.json(
        {
          success: false,
          message: "Too many requests. Please try again shortly.",
        },
        {
          status: 429,
          headers: {
            ...CACHE_HEADERS,
            "Retry-After": String(rate.retryAfter),
          },
        }
      );
    }

    const { searchParams } = new URL(request.url);

    const search = searchParams.get("search")?.trim() ?? "";
    const category = searchParams.get("category")?.trim() ?? "";
    const requestedStatus = searchParams.get("status") ?? "all";

    if (
      search.length > MAX_SEARCH_LENGTH ||
      category.length > MAX_CATEGORY_LENGTH
    ) {
      return jsonResponse(
        {
          success: false,
          message: "Search or category filter is too long.",
        },
        400
      );
    }

    const page = parsePositiveInteger(
      searchParams.get("page"),
      1,
      MAX_PAGE
    );

    const limit = parsePositiveInteger(
      searchParams.get("limit"),
      20,
      MAX_LIMIT
    );

    if (page === null || limit === null) {
      return jsonResponse(
        {
          success: false,
          message: "Invalid pagination values.",
        },
        400
      );
    }

    const allowedStatuses = [
      "all",
      "active",
      "inactive",
      "archived",
    ];

    if (!allowedStatuses.includes(requestedStatus)) {
      return jsonResponse(
        {
          success: false,
          message: "Invalid product status filter.",
        },
        400
      );
    }

    await connectDB();

    const filter: Record<string, unknown> = {};

    if (requestedStatus === "all") {
      filter.status = { $ne: "archived" };
    } else if (requestedStatus !== "all") {
      filter.status = requestedStatus;
    }

    if (category) {
      filter.category = category;
    }

    if (search) {
      const safeSearch = escapeRegex(search);

      filter.$or = [
        { name: { $regex: safeSearch, $options: "i" } },
        { category: { $regex: safeSearch, $options: "i" } },
      ];
    }

    const skip = (page - 1) * limit;

    const [products, total] = await Promise.all([
      Product.find(filter)
        .sort({ id: 1 })
        .skip(skip)
        .limit(limit)
        .lean(),

      Product.countDocuments(filter),
    ]);

    return jsonResponse({
      success: true,
      products: products.map((product) => ({
        ...product,
        _id: String(product._id),
        images: (product.images ?? []).map((image) => ({
          ...image,
          _id: String(image._id),
        })),
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error(
      "Admin products retrieval error:",
      error instanceof Error ? error.message : "Unknown error"
    );

    return jsonResponse(
      {
        success: false,
        message: "Unable to retrieve products.",
      },
      500
    );
  }
}
