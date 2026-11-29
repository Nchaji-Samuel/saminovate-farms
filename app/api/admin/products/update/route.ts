
import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";

import { connectDB } from "@/lib/db";
import { getAdminUser } from "@/lib/admin";
import { Product } from "@/lib/models/Product";
import { isSameOrigin } from "@/lib/security";
import { rateLimit } from "@/lib/rateLimit";
import { REGIONS } from "@/lib/delivery";
import { getDistrictsForRegion } from "@/lib/data/ghana-districts";

const allowedStatuses = ["active", "inactive", "archived"] as const;
const allowedRegions = REGIONS.map((region) => region.name);

type ProductStatus = (typeof allowedStatuses)[number];

type DeliveryDistrict = {
  region: string;
  districts: string[];
};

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

  if (
    deliveryRegions.some((region) => !seenRegions.has(region))
  ) {
    return null;
  }

  return result;
}

export async function PATCH(request: NextRequest) {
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
        { success: false, message: "Administrator access required." },
        { status: 403 }
      );
    }

    const limit = rateLimit(
      `admin-product-update:${admin.id}`,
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

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, message: "Invalid JSON body." },
        { status: 400 }
      );
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { success: false, message: "Invalid request data." },
        { status: 400 }
      );
    }

    const data = body as Record<string, unknown>;
    const productId = data.productId;

    // Accept either the legacy numeric product ID or MongoDB _id.
    const isNumericId =
      typeof productId === "number" &&
      Number.isInteger(productId) &&
      productId >= 1;

    const isMongoId =
      typeof productId === "string" &&
      mongoose.isValidObjectId(productId);

    if (!isNumericId && !isMongoId) {
      return NextResponse.json(
        { success: false, message: "Invalid product ID." },
        { status: 400 }
      );
    }

    const productFilter = isMongoId
      ? { _id: new mongoose.Types.ObjectId(productId as string) }
      : { id: productId as number };

    const updates: Record<string, unknown> = {};

    if ("name" in data) {
      if (
        typeof data.name !== "string" ||
        data.name.trim().length < 1 ||
        data.name.trim().length > 200
      ) {
        return NextResponse.json(
          {
            success: false,
            message: "Product name must be 1-200 characters.",
          },
          { status: 400 }
        );
      }

      updates.name = data.name.trim();
    }

    if ("description" in data) {
      if (
        typeof data.description !== "string" ||
        data.description.length > 5000
      ) {
        return NextResponse.json(
          {
            success: false,
            message: "Description cannot exceed 5000 characters.",
          },
          { status: 400 }
        );
      }

      updates.description = data.description.trim();
    }

    if ("category" in data) {
      if (
        typeof data.category !== "string" ||
        !/^[a-z0-9-]{1,80}$/.test(data.category)
      ) {
        return NextResponse.json(
          { success: false, message: "Invalid product category." },
          { status: 400 }
        );
      }

      updates.category = data.category;
    }

    if ("price" in data) {
      if (
        typeof data.price !== "number" ||
        !Number.isFinite(data.price) ||
        data.price < 0
      ) {
        return NextResponse.json(
          { success: false, message: "Enter a valid selling price." },
          { status: 400 }
        );
      }

      updates.price = data.price;
    }

    if ("oldPrice" in data) {
      if (data.oldPrice === null) {
        // Remove the previous price using $unset.
      } else if (
        typeof data.oldPrice !== "number" ||
        !Number.isFinite(data.oldPrice) ||
        data.oldPrice < 0
      ) {
        return NextResponse.json(
          { success: false, message: "Enter a valid previous price." },
          { status: 400 }
        );
      } else {
        updates.oldPrice = data.oldPrice;
      }
    }

    if ("stock" in data) {
      if (
        typeof data.stock !== "number" ||
        !Number.isInteger(data.stock) ||
        data.stock < 0
      ) {
        return NextResponse.json(
          {
            success: false,
            message: "Stock must be a whole number of zero or more.",
          },
          { status: 400 }
        );
      }

      updates.stock = data.stock;
    }

    if ("status" in data) {
      if (
        typeof data.status !== "string" ||
        !allowedStatuses.includes(data.status as ProductStatus)
      ) {
        return NextResponse.json(
          { success: false, message: "Invalid product status." },
          { status: 400 }
        );
      }

      updates.status = data.status;
    }

    if ("deliveryRegions" in data) {
      const submittedRegions = data.deliveryRegions;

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

      updates.deliveryRegions = submittedRegions;
    }

    if ("deliveryDistricts" in data) {
      // Use submitted regions when supplied; otherwise validate against
      // the product's existing delivery regions.
      let regionsForDistricts: string[];

      if ("deliveryRegions" in updates) {
        regionsForDistricts = updates.deliveryRegions as string[];
      } else {
        await connectDB();

        const currentProduct = await Product.findOne(productFilter)
          .select("deliveryRegions")
          .lean();

        if (!currentProduct) {
          return NextResponse.json(
            { success: false, message: "Product not found." },
            { status: 404 }
          );
        }

        regionsForDistricts = Array.isArray(currentProduct.deliveryRegions)
          ? currentProduct.deliveryRegions
          : [...allowedRegions];
      }

      const validatedDistricts = validateDeliveryDistricts(
        data.deliveryDistricts,
        regionsForDistricts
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

      updates.deliveryDistricts = validatedDistricts;
    }

    const removingOldPrice = data.oldPrice === null;

    if (Object.keys(updates).length === 0 && !removingOldPrice) {
      return NextResponse.json(
        {
          success: false,
          message: "No valid product changes were supplied.",
        },
        { status: 400 }
      );
    }

    await connectDB();

    const existingProduct = await Product.findOne(productFilter)
      .select("id price oldPrice")
      .lean();

    if (!existingProduct) {
      return NextResponse.json(
        { success: false, message: "Product not found." },
        { status: 404 }
      );
    }

    const nextPrice =
      typeof updates.price === "number"
        ? updates.price
        : existingProduct.price;

    const nextOldPrice = removingOldPrice
      ? undefined
      : "oldPrice" in updates
        ? updates.oldPrice
        : existingProduct.oldPrice;

    if (
      typeof nextOldPrice === "number" &&
      nextOldPrice <= nextPrice
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Previous price must be higher than the selling price.",
        },
        { status: 400 }
      );
    }

    if (!mongoose.isValidObjectId(admin.id)) {
      return NextResponse.json(
        { success: false, message: "Invalid administrator account." },
        { status: 403 }
      );
    }

    updates.updatedBy = new mongoose.Types.ObjectId(admin.id);

    const updateOperation: {
      $set?: Record<string, unknown>;
      $unset?: Record<string, 1>;
    } = {};

    if (Object.keys(updates).length > 0) {
      updateOperation.$set = updates;
    }

    if (removingOldPrice) {
      updateOperation.$unset = { oldPrice: 1 };
    }

    const updatedProduct = await Product.findOneAndUpdate(
      productFilter,
      updateOperation,
      {
        new: true,
        runValidators: true,
      }
    ).select(
      "id name description category price oldPrice stock status images deliveryRegions deliveryDistricts"
    );

    if (!updatedProduct) {
      return NextResponse.json(
        { success: false, message: "Product could not be updated." },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: "Product updated successfully.",
        product: {
          ...updatedProduct.toObject(),
          _id: String(updatedProduct._id),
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
      "Admin product update error:",
      error instanceof Error ? error.message : "Unknown error"
    );

    return NextResponse.json(
      {
        success: false,
        message: "Unable to update product.",
      },
      { status: 500 }
    );
  }
}
