
import { connection, NextRequest, NextResponse } from "next/server";

import { connectDB } from "@/lib/db";
import { getAdminUser } from "@/lib/admin";
import { Product } from "@/lib/models/Product";

// Escape special regular-expression characters in user search text.
function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function GET(request: NextRequest) {
  await connection();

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

    const { searchParams } = new URL(request.url);

    const search = searchParams.get("search")?.trim() ?? "";
    const category = searchParams.get("category")?.trim() ?? "";
    const requestedStatus = searchParams.get("status") ?? "all";

    const page = Math.max(
      1,
      Math.min(10000, Number(searchParams.get("page")) || 1)
    );

    const limit = Math.max(
      1,
      Math.min(100, Number(searchParams.get("limit")) || 20)
    );

    const filter: Record<string, unknown> = {};

    if (requestedStatus === "all") {
      filter.status = { $ne: "archived" };
    } else if (
      ["active", "inactive", "archived"].includes(requestedStatus)
    ) {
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

    const [products, total] = await Promise.all([
      Product.find(filter)
        .sort({ id: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),

      Product.countDocuments(filter),
    ]);

    return NextResponse.json(
      {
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
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error(
      "Admin products retrieval error:",
      error instanceof Error ? error.message : "Unknown error"
    );

    return NextResponse.json(
      {
        success: false,
        message: "Unable to retrieve products.",
      },
      { status: 500 }
    );
  }
}
