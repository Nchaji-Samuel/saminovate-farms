
import { connection, NextRequest, NextResponse } from "next/server";

import { connectDB } from "@/lib/db";
import { Product } from "@/lib/models/Product";

export async function GET(request: NextRequest) {
  // Keep Next.js prerendering signals outside the error handler.
  await connection();

  try {
    const idsParam = request.nextUrl.searchParams.get("ids");

    if (!idsParam) {
      return NextResponse.json(
        { success: false, error: "Product IDs are required." },
        { status: 400 }
      );
    }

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

    await connectDB();

    const products = await Product.find({
      id: { $in: ids },
      status: "active",
    })
      .select(
        "id name description category price oldPrice rating reviews stock emoji images deliveryRegions deliveryDistricts"
      )
      .sort({ id: 1 })
      .lean();

    return NextResponse.json(
      {
        success: true,
        products: products.map((product) => ({
          id: product.id,
          name: product.name,
          description: product.description,
          category: product.category,
          price: product.price,
          oldPrice: product.oldPrice,
          rating: product.rating,
          reviews: product.reviews,
          stock: product.stock,
          emoji: product.emoji,

          // Product delivery coverage.
          // Missing district configuration remains compatible
          // with older products.
          deliveryRegions: product.deliveryRegions ?? [],
          deliveryDistricts: product.deliveryDistricts ?? [],

          images: product.images
            .sort((a, b) => a.position - b.position)
            .map((image) => ({
              url: image.url,
              alt: image.alt,
              position: image.position,
            })),
        })),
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
