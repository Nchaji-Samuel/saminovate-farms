
import {
  connection,
  NextRequest,
  NextResponse,
} from "next/server";

import { connectDB } from "@/lib/db";
import { getAdminUser } from "@/lib/admin";
import { isSameOrigin, clientIp } from "@/lib/security";
import { rateLimit } from "@/lib/rateLimit";
import { Product } from "@/lib/models/Product";

import {
  allProducts,
  flashSales,
  topSelling,
  accessories,
  trendingFashion,
  featuredShoes,
  moreProducts,
} from "@/lib/products";

const collectionGroups = [
  { name: "flash-sales", products: flashSales },
  { name: "top-selling", products: topSelling },
  { name: "accessories", products: accessories },
  { name: "trending-fashion", products: trendingFashion },
  { name: "featured-shoes", products: featuredShoes },
  { name: "more-products", products: moreProducts },
];

function jsonResponse(
  body: Record<string, unknown>,
  status = 200,
  retryAfter?: number
) {
  const headers = new Headers({
    "Cache-Control": "no-store, no-cache, must-revalidate",
    Pragma: "no-cache",
    Expires: "0",
  });

  if (retryAfter !== undefined) {
    headers.set("Retry-After", String(retryAfter));
  }

  return NextResponse.json(body, { status, headers });
}

export async function POST(request: NextRequest) {
  await connection();

  try {
    if (!isSameOrigin(request)) {
      return jsonResponse(
        { success: false, message: "Invalid request origin." },
        403
      );
    }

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

    const limit = rateLimit(
      `admin-product-migration:${admin.id}:${clientIp(request)}`,
      3,
      60_000
    );

    if (!limit.ok) {
      return jsonResponse(
        {
          success: false,
          message: "Too many requests. Please try again later.",
        },
        429,
        limit.retryAfter
      );
    }

    if (!Array.isArray(allProducts) || allProducts.length === 0) {
      return jsonResponse(
        {
          success: false,
          message: "No source products are available for migration.",
        },
        500
      );
    }

    const collectionMap = new Map<number, string[]>();

    for (const group of collectionGroups) {
      for (const product of group.products) {
        const existing = collectionMap.get(product.id) ?? [];

        if (!existing.includes(group.name)) {
          existing.push(group.name);
        }

        collectionMap.set(product.id, existing);
      }
    }

    const seenIds = new Set<number>();

    for (const product of allProducts) {
      if (
        !Number.isSafeInteger(product.id) ||
        product.id < 1 ||
        seenIds.has(product.id)
      ) {
        return jsonResponse(
          {
            success: false,
            message:
              "The source product list contains an invalid or duplicate product ID.",
          },
          500
        );
      }

      seenIds.add(product.id);
    }

    await connectDB();

    const operations = allProducts.map((product) => ({
      updateOne: {
        filter: { id: product.id },
        update: {
          $setOnInsert: {
            id: product.id,
            name: product.name,
            description: "",
            category: product.category,
            emoji: product.emoji,
            price: product.price,
            ...(product.oldPrice !== undefined
              ? { oldPrice: product.oldPrice }
              : {}),
            rating: product.rating ?? 0,
            reviews: product.reviews ?? 0,
            stock: product.stock ?? 10,
            status: "active",
            images: [],
            specifications: [],
            collections: collectionMap.get(product.id) ?? [],
            createdBy: admin.id,
          },
        },
        upsert: true,
      },
    }));

    const result = await Product.bulkWrite(operations, {
      ordered: false,
    });

    const totalProducts = await Product.countDocuments();

    return jsonResponse({
      success: true,
      message: "Product migration completed.",
      summary: {
        sourceProducts: allProducts.length,
        newlyImported: result.upsertedCount,
        alreadyExisting: result.matchedCount,
        totalProductsInDatabase: totalProducts,
      },
    });
  } catch (error) {
    console.error(
      "Product migration error:",
      error instanceof Error ? error.message : "Unknown error"
    );

    return jsonResponse(
      {
        success: false,
        message: "Unable to migrate products.",
      },
      500
    );
  }
}
