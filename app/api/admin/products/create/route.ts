
import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";

import { connectDB } from "@/lib/db";
import { getAdminUser } from "@/lib/admin";
import { Product } from "@/lib/models/Product";
import { Counter } from "@/lib/models/Counter";
import { isSameOrigin } from "@/lib/security";
import { rateLimit } from "@/lib/rateLimit";
import { REGIONS } from "@/lib/delivery";
import { getDistrictsForRegion } from "@/lib/data/ghana-districts";

const allowedCategories = [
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
] as const;

const allowedRegions = REGIONS.map((region) => region.name);

type ProductStatus = "active" | "inactive" | "archived";

type DeliveryDistrict = {
  region: string;
  districts: string[];
};

function isValidText(
  value: unknown,
  maxLength: number
): value is string {
  return (
    typeof value === "string" &&
    value.trim().length > 0 &&
    value.trim().length <= maxLength
  );
}

function validateDeliveryDistricts(
  value: unknown,
  deliveryRegions: string[]
): DeliveryDistrict[] | null {
  if (!Array.isArray(value) || value.length === 0) {
    return null;
  }

  const result: DeliveryDistrict[] = [];
  const seenRegions = new Set<string>();

  for (const entry of value) {
    if (
      !entry ||
      typeof entry !== "object" ||
      Array.isArray(entry)
    ) {
      return null;
    }

    const item = entry as Record<string, unknown>;
    const region = item.region;
    const districts = item.districts;

    if (
      typeof region !== "string" ||
      !deliveryRegions.includes(region) ||
      seenRegions.has(region) ||
      !Array.isArray(districts) ||
      districts.length === 0 ||
      districts.some(
        (district: unknown) =>
          typeof district !== "string" ||
          !getDistrictsForRegion(region).includes(district)
      ) ||
      new Set(districts).size !== districts.length
    ) {
      return null;
    }

    seenRegions.add(region);

    result.push({
      region,
      districts: districts as string[],
    });
  }

  // Every selected delivery region must have district coverage.
  if (
    deliveryRegions.some((region) => !seenRegions.has(region))
  ) {
    return null;
  }

  return result;
}

export async function POST(request: NextRequest) {
  try {
    // Verify that the request comes from our own website.
    if (!isSameOrigin(request)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid request origin.",
        },
        { status: 403 }
      );
    }

    // Verify administrator access.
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

    // Limit product creation requests.
    const allowed = await rateLimit(
      `admin-product-create:${admin.id}`,
      10,
      60
    );

    if (!allowed) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Too many product creation attempts. Please try again later.",
        },
        { status: 429 }
      );
    }

    // Read and validate the submitted information.
    const body: unknown = await request.json();

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body)
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid product information.",
        },
        { status: 400 }
      );
    }

    const data = body as Record<string, unknown>;

    const name = data.name;
    const description = data.description ?? "";
    const category = data.category;
    const price = data.price;
    const oldPrice = data.oldPrice;
    const stock = data.stock;
    const status = data.status ?? "active";

    // Validate product name.
    if (!isValidText(name, 200)) {
      return NextResponse.json(
        {
          success: false,
          message: "Enter a valid product name.",
        },
        { status: 400 }
      );
    }

    // Validate description.
    if (
      typeof description !== "string" ||
      description.length > 5000
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Product description is too long or invalid.",
        },
        { status: 400 }
      );
    }

    // Validate category.
    if (
      typeof category !== "string" ||
      !allowedCategories.includes(
        category as (typeof allowedCategories)[number]
      )
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Select a valid product category.",
        },
        { status: 400 }
      );
    }

    // Validate current selling price.
    if (
      typeof price !== "number" ||
      !Number.isFinite(price) ||
      price < 0
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Enter a valid product price.",
        },
        { status: 400 }
      );
    }

    // Validate promotional/reference price.
    if (
      oldPrice !== undefined &&
      oldPrice !== null &&
      (
        typeof oldPrice !== "number" ||
        !Number.isFinite(oldPrice) ||
        oldPrice <= price
      )
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Old price must be greater than the current selling price.",
        },
        { status: 400 }
      );
    }

    // Validate available stock.
    if (
      typeof stock !== "number" ||
      !Number.isInteger(stock) ||
      stock < 0
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Enter a valid whole-number stock quantity.",
        },
        { status: 400 }
      );
    }

    // Validate product status.
    if (
      status !== "active" &&
      status !== "inactive" &&
      status !== "archived"
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid product status.",
        },
        { status: 400 }
      );
    }

    const productStatus: ProductStatus = status;

    // Validate delivery regions.
    // Older clients that do not submit regions default to nationwide delivery.
    const submittedRegions = data.deliveryRegions;

    let deliveryRegions: string[] = [...allowedRegions];

    if (submittedRegions !== undefined) {
      if (
        !Array.isArray(submittedRegions) ||
        submittedRegions.length === 0 ||
        submittedRegions.some(
          (region: unknown) =>
            typeof region !== "string" ||
            !allowedRegions.includes(region)
        ) ||
        new Set(submittedRegions).size !== submittedRegions.length
      ) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Select at least one valid delivery region. Duplicate or invalid regions are not allowed.",
          },
          { status: 400 }
        );
      }

      deliveryRegions = submittedRegions as string[];
    }

    // Validate delivery districts when supplied.
    // Missing deliveryDistricts preserves legacy region-wide delivery.
    let deliveryDistricts: DeliveryDistrict[] = [];

    if (data.deliveryDistricts !== undefined) {
      const validatedDistricts = validateDeliveryDistricts(
        data.deliveryDistricts,
        deliveryRegions
      );

      if (!validatedDistricts) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Select at least one valid district for every selected delivery region. Duplicate or invalid districts are not allowed.",
          },
          { status: 400 }
        );
      }

      deliveryDistricts = validatedDistricts;
    }

    // Connect to MongoDB.
    await connectDB();

    if (!mongoose.isValidObjectId(admin.id)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid administrator account.",
        },
        { status: 403 }
      );
    }

    // Find the highest existing product ID.
    const highestProduct = await Product.findOne({})
      .sort({ id: -1 })
      .select("id")
      .lean();

    const minimumSequence = highestProduct?.id ?? 0;

    // Initialise the counter if it does not exist.
    await Counter.updateOne(
      { _id: "product" },
      {
        $setOnInsert: {
          sequence: minimumSequence,
        },
      },
      { upsert: true }
    );

    // Ensure the counter is not behind existing product IDs.
    await Counter.updateOne(
      { _id: "product" },
      {
        $max: {
          sequence: minimumSequence,
        },
      }
    );

    // Atomically generate the next product ID.
    const counter = await Counter.findOneAndUpdate(
      { _id: "product" },
      {
        $inc: {
          sequence: 1,
        },
      },
      {
        new: true,
      }
    );

    if (!counter) {
      throw new Error("Unable to generate a product ID.");
    }

    // Create the new product.
    const product = new Product({
      id: counter.sequence,
      name: name.trim(),
      description: description.trim(),
      category,
      price,
      ...(oldPrice !== undefined && oldPrice !== null
        ? { oldPrice }
        : {}),
      stock,
      status: productStatus,
      deliveryRegions,
      deliveryDistricts,
      emoji: "📦",
      images: [],
      specifications: [],
      collections: [],
      createdBy: new mongoose.Types.ObjectId(admin.id),
      updatedBy: new mongoose.Types.ObjectId(admin.id),
    });

    await product.save();

    // Return the newly created product.
    return NextResponse.json(
      {
        success: true,
        message: "Product created successfully.",
        product: {
          id: product.id,
          name: product.name,
          category: product.category,
          price: product.price,
          oldPrice: product.oldPrice,
          stock: product.stock,
          status: product.status,
          deliveryRegions: product.deliveryRegions,
          deliveryDistricts: product.deliveryDistricts,
          images: product.images,
        },
      },
      {
        status: 201,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error("Admin product creation error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to create product. Please try again.",
      },
      { status: 500 }
    );
  }
}
