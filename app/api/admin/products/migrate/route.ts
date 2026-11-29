
import { NextRequest, NextResponse } from "next/server";

import { connectDB } from "@/lib/db";
import { getAdminUser } from "@/lib/admin";
import { isSameOrigin } from "@/lib/security";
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

export async function POST(request: NextRequest) {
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
      `admin-product-migration:${admin.id}`,
      3,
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

    await connectDB();

    const collectionMap = new Map<number, string[]>();

    for (const group of collectionGroups) {
      for (const product of group.products) {
        const existing = collectionMap.get(product.id) ?? [];
        existing.push(group.name);
        collectionMap.set(product.id, existing);
      }
    }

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

    return NextResponse.json(
      {
        success: true,
        message: "Product migration completed.",
        summary: {
          sourceProducts: allProducts.length,
          newlyImported: result.upsertedCount,
          alreadyExisting: result.matchedCount,
          totalProductsInDatabase: totalProducts,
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
      "Product migration error:",
      error instanceof Error ? error.message : "Unknown error"
    );

    return NextResponse.json(
      {
        success: false,
        message: "Unable to migrate products.",
      },
      { status: 500 }
    );
  }
}
