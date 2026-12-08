
import mongoose from "mongoose";
import {
  connection,
  NextRequest,
  NextResponse,
} from "next/server";

import { connectDB } from "@/lib/db";
import { getAdminUser } from "@/lib/admin";
import { Product } from "@/lib/models/Product";
import { Category } from "@/lib/models/Category";
import {
  clientIp,
  isSameOrigin,
} from "@/lib/security";
import { rateLimit } from "@/lib/rateLimit";
import { REGIONS } from "@/lib/delivery";
import { getDistrictsForRegion } from "@/lib/data/ghana-districts";

const MAX_BODY_SIZE = 16 * 1024;
const MAX_PRICE = 1_000_000_000;
const MAX_STOCK = 1_000_000;

const allowedStatuses = [
  "active",
  "inactive",
  "archived",
] as const;

const allowedRegions = REGIONS.map((region) => region.name);

const ALLOWED_FIELDS = new Set([
  "productId",
  "name",
  "description",
  "category",
  "price",
  "oldPrice",
  "stock",
  "status",
  "featured",
  "trending",
  "topSelling",
  "deliveryRegions",
  "deliveryDistricts",
]);

type ProductStatus = (typeof allowedStatuses)[number];

type DeliveryDistrict = {
  region: string;
  districts: string[];
};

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

async function readRequestBody(
  request: NextRequest
): Promise<unknown> {
  const contentLength = request.headers.get("content-length");

  if (contentLength !== null) {
    if (!/^\d+$/.test(contentLength)) {
      throw new Error("INVALID_CONTENT_LENGTH");
    }

    const size = Number(contentLength);

    if (
      !Number.isSafeInteger(size) ||
      size > MAX_BODY_SIZE
    ) {
      throw new Error("BODY_TOO_LARGE");
    }
  }

  const contentType = request.headers
    .get("content-type")
    ?.split(";")[0]
    .trim()
    .toLowerCase();

  if (contentType !== "application/json") {
    throw new Error("INVALID_CONTENT_TYPE");
  }

  if (!request.body) {
    throw new Error("EMPTY_BODY");
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalSize = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();

      if (done) break;

      totalSize += value.byteLength;

      if (totalSize > MAX_BODY_SIZE) {
        await reader.cancel();
        throw new Error("BODY_TOO_LARGE");
      }

      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  if (totalSize === 0) {
    throw new Error("EMPTY_BODY");
  }

  const bytes = new Uint8Array(totalSize);
  let offset = 0;

  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  let text: string;

  try {
    text = new TextDecoder("utf-8", {
      fatal: true,
    }).decode(bytes);
  } catch {
    throw new Error("INVALID_ENCODING");
  }

  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new Error("INVALID_JSON");
  }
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

  if (
    deliveryRegions.some((region) => !seenRegions.has(region))
  ) {
    return null;
  }

  return result;
}

export async function PATCH(request: NextRequest) {
  // Allow request-specific authentication during production rendering.
  await connection();

  try {
    if (!isSameOrigin(request)) {
      return jsonResponse(
        {
          success: false,
          message: "Invalid request origin.",
        },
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

    if (!mongoose.isValidObjectId(admin.id)) {
      return jsonResponse(
        {
          success: false,
          message: "Invalid administrator account.",
        },
        403
      );
    }

    const limit = rateLimit(
      `admin-product-update:${admin.id}:${clientIp(request)}`,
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
            ...CACHE_HEADERS,
            "Retry-After": String(limit.retryAfter),
          },
        }
      );
    }

    let body: unknown;

    try {
      body = await readRequestBody(request);
    } catch (error) {
      const reason =
        error instanceof Error ? error.message : "";

      if (reason === "BODY_TOO_LARGE") {
        return jsonResponse(
          {
            success: false,
            message: "Request body is too large.",
          },
          413
        );
      }

      if (reason === "INVALID_CONTENT_TYPE") {
        return jsonResponse(
          {
            success: false,
            message: "Content-Type must be application/json.",
          },
          415
        );
      }

      return jsonResponse(
        {
          success: false,
          message: "Invalid or incomplete request body.",
        },
        400
      );
    }

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body)
    ) {
      return jsonResponse(
        {
          success: false,
          message: "Invalid request data.",
        },
        400
      );
    }

    const data = body as Record<string, unknown>;

    if (
      Object.keys(data).some(
        (field) => !ALLOWED_FIELDS.has(field)
      )
    ) {
      return jsonResponse(
        {
          success: false,
          message: "The request contains unsupported fields.",
        },
        400
      );
    }

    const productId = data.productId;

    const isNumericId =
      typeof productId === "number" &&
      Number.isSafeInteger(productId) &&
      productId >= 1;

    const isMongoId =
      typeof productId === "string" &&
      /^[a-f\d]{24}$/i.test(productId);

    if (!isNumericId && !isMongoId) {
      return jsonResponse(
        {
          success: false,
          message: "Invalid product ID.",
        },
        400
      );
    }

    const productFilter = isMongoId
      ? {
          _id: new mongoose.Types.ObjectId(productId as string),
        }
      : {
          id: productId as number,
        };

    const updates: Record<string, unknown> = {};

    if ("name" in data) {
      if (
        typeof data.name !== "string" ||
        data.name.trim().length < 1 ||
        data.name.trim().length > 200
      ) {
        return jsonResponse(
          {
            success: false,
            message: "Product name must be 1-200 characters.",
          },
          400
        );
      }

      updates.name = data.name.trim();
    }

    if ("description" in data) {
      if (
        typeof data.description !== "string" ||
        data.description.trim().length > 5000
      ) {
        return jsonResponse(
          {
            success: false,
            message: "Description cannot exceed 5000 characters.",
          },
          400
        );
      }

      updates.description = data.description.trim();
    }

    if ("category" in data) {
      if (
        typeof data.category !== "string" ||
        !/^[a-z0-9-]{1,80}$/.test(data.category)
      ) {
        return jsonResponse(
          {
            success: false,
            message: "Invalid product category.",
          },
          400
        );
      }

      updates.category = data.category;
    }

    if ("price" in data) {
      if (
        typeof data.price !== "number" ||
        !Number.isFinite(data.price) ||
        data.price < 0 ||
        data.price > MAX_PRICE
      ) {
        return jsonResponse(
          {
            success: false,
            message: "Enter a valid selling price.",
          },
          400
        );
      }

      updates.price = data.price;
    }

    if ("oldPrice" in data) {
      if (data.oldPrice === null) {
        // The old price will be removed using $unset below.
      } else if (
        typeof data.oldPrice !== "number" ||
        !Number.isFinite(data.oldPrice) ||
        data.oldPrice < 0 ||
        data.oldPrice > MAX_PRICE
      ) {
        return jsonResponse(
          {
            success: false,
            message: "Enter a valid previous price.",
          },
          400
        );
      } else {
        updates.oldPrice = data.oldPrice;
      }
    }

    if ("stock" in data) {
      if (
        typeof data.stock !== "number" ||
        !Number.isSafeInteger(data.stock) ||
        data.stock < 0 ||
        data.stock > MAX_STOCK
      ) {
        return jsonResponse(
          {
            success: false,
            message: "Stock must be a valid whole number.",
          },
          400
        );
      }

      updates.stock = data.stock;
    }

    if ("status" in data) {
      if (
        typeof data.status !== "string" ||
        !allowedStatuses.includes(data.status as ProductStatus)
      ) {
        return jsonResponse(
          {
            success: false,
            message: "Invalid product status.",
          },
          400
        );
      }

      updates.status = data.status;
    }

    for (const flag of [
      "featured",
      "trending",
      "topSelling",
    ] as const) {
      if (flag in data) {
        if (typeof data[flag] !== "boolean") {
          return jsonResponse(
            {
              success: false,
              message: `Invalid value for ${flag}.`,
            },
            400
          );
        }

        updates[flag] = data[flag];
      }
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
        return jsonResponse(
          {
            success: false,
            message:
              "Select at least one valid delivery region. Duplicate or invalid regions are not allowed.",
          },
          400
        );
      }

      updates.deliveryRegions = submittedRegions;
    }

    await connectDB();

    const existingProduct = await Product.findOne(productFilter)
      .select("id price oldPrice category deliveryRegions")
      .lean();

    if (!existingProduct) {
      return jsonResponse(
        {
          success: false,
          message: "Product not found.",
        },
        404
      );
    }

    if ("deliveryDistricts" in data) {
      const regionsForDistricts =
        "deliveryRegions" in updates
          ? (updates.deliveryRegions as string[])
          : Array.isArray(existingProduct.deliveryRegions) &&
              existingProduct.deliveryRegions.length > 0
            ? existingProduct.deliveryRegions
            : [...allowedRegions];

      const validatedDistricts = validateDeliveryDistricts(
        data.deliveryDistricts,
        regionsForDistricts
      );

      if (!validatedDistricts) {
        return jsonResponse(
          {
            success: false,
            message:
              "Select at least one valid district for every selected delivery region. Duplicate or invalid districts are not allowed.",
          },
          400
        );
      }

      updates.deliveryDistricts = validatedDistricts;
    }

    const removingOldPrice = data.oldPrice === null;

    if (
      Object.keys(updates).length === 0 &&
      !removingOldPrice
    ) {
      return jsonResponse(
        {
          success: false,
          message: "No valid product changes were supplied.",
        },
        400
      );
    }

    if (
      typeof updates.category === "string" &&
      updates.category !== existingProduct.category
    ) {
      const activeCategory = await Category.findOne({
        slug: updates.category,
        isActive: true,
      })
        .select("_id")
        .lean();

      if (!activeCategory) {
        return jsonResponse(
          {
            success: false,
            message:
              "This category is unavailable. Select an active category.",
          },
          400
        );
      }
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
      return jsonResponse(
        {
          success: false,
          message:
            "Previous price must be higher than the selling price.",
        },
        400
      );
    }

    updates.updatedBy = new mongoose.Types.ObjectId(admin.id);

    const updateOperation: {
      $set?: Record<string, unknown>;
      $unset?: Record<string, 1>;
    } = {};

    updateOperation.$set = updates;

    if (removingOldPrice) {
      updateOperation.$unset = {
        oldPrice: 1,
      };
    }

    const updatedProduct = await Product.findOneAndUpdate(
      productFilter,
      updateOperation,
      {
        new: true,
        runValidators: true,
      }
    ).select(
      "id name description category price oldPrice stock status featured trending topSelling images deliveryRegions deliveryDistricts"
    );

    if (!updatedProduct) {
      return jsonResponse(
        {
          success: false,
          message: "Product could not be updated.",
        },
        404
      );
    }

    return jsonResponse({
      success: true,
      message: "Product updated successfully.",
      product: {
        ...updatedProduct.toObject(),
        _id: String(updatedProduct._id),
      },
    });
  } catch (error) {
    console.error(
      "Admin product update error:",
      error instanceof Error ? error.message : "Unknown error"
    );

    return jsonResponse(
      {
        success: false,
        message: "Unable to update product.",
      },
      500
    );
  }
}
