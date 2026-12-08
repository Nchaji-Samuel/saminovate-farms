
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
import { Counter } from "@/lib/models/Counter";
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

const allowedRegions = REGIONS.map((region) => region.name);

const ALLOWED_FIELDS = new Set([
  "name",
  "description",
  "category",
  "price",
  "oldPrice",
  "stock",
  "status",
  "deliveryRegions",
  "deliveryDistricts",
]);

type ProductStatus = "active" | "inactive" | "archived";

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

  if (
    deliveryRegions.some((region) => !seenRegions.has(region))
  ) {
    return null;
  }

  return result;
}

export async function POST(request: NextRequest) {
  // Ensure request-specific APIs are evaluated dynamically.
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
      `admin-product-create:${admin.id}:${clientIp(request)}`,
      10,
      60_000
    );

    if (!limit.ok) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Too many product creation attempts. Please try again later.",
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
          message: "Invalid product information.",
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

    const name = data.name;
    const description = data.description ?? "";
    const category = data.category;
    const price = data.price;
    const oldPrice = data.oldPrice;
    const stock = data.stock;
    const status = data.status ?? "active";

    if (!isValidText(name, 200)) {
      return jsonResponse(
        {
          success: false,
          message: "Enter a valid product name.",
        },
        400
      );
    }

    if (
      typeof description !== "string" ||
      description.trim().length > 5000
    ) {
      return jsonResponse(
        {
          success: false,
          message: "Product description is too long or invalid.",
        },
        400
      );
    }

    if (
      typeof category !== "string" ||
      !/^[a-z0-9-]{1,80}$/.test(category)
    ) {
      return jsonResponse(
        {
          success: false,
          message: "Select a valid product category.",
        },
        400
      );
    }

    if (
      typeof price !== "number" ||
      !Number.isFinite(price) ||
      price < 0 ||
      price > MAX_PRICE
    ) {
      return jsonResponse(
        {
          success: false,
          message: "Enter a valid product price.",
        },
        400
      );
    }

    if (
      oldPrice !== undefined &&
      oldPrice !== null &&
      (
        typeof oldPrice !== "number" ||
        !Number.isFinite(oldPrice) ||
        oldPrice <= price ||
        oldPrice > MAX_PRICE
      )
    ) {
      return jsonResponse(
        {
          success: false,
          message:
            "Old price must be greater than the current selling price and within the allowed price limit.",
        },
        400
      );
    }

    if (
      typeof stock !== "number" ||
      !Number.isSafeInteger(stock) ||
      stock < 0 ||
      stock > MAX_STOCK
    ) {
      return jsonResponse(
        {
          success: false,
          message: "Enter a valid whole-number stock quantity.",
        },
        400
      );
    }

    if (
      status !== "active" &&
      status !== "inactive" &&
      status !== "archived"
    ) {
      return jsonResponse(
        {
          success: false,
          message: "Invalid product status.",
        },
        400
      );
    }

    const productStatus: ProductStatus = status;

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
        return jsonResponse(
          {
            success: false,
            message:
              "Select at least one valid delivery region. Duplicate or invalid regions are not allowed.",
          },
          400
        );
      }

      deliveryRegions = submittedRegions as string[];
    }

    let deliveryDistricts: DeliveryDistrict[] = [];

    if (data.deliveryDistricts !== undefined) {
      const validatedDistricts = validateDeliveryDistricts(
        data.deliveryDistricts,
        deliveryRegions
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

      deliveryDistricts = validatedDistricts;
    }

    await connectDB();

    const activeCategory = await Category.findOne({
      slug: category,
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

    const highestProduct = await Product.findOne({})
      .sort({ id: -1 })
      .select("id")
      .lean();

    const minimumSequence = highestProduct?.id ?? 0;

    if (
      !Number.isSafeInteger(minimumSequence) ||
      minimumSequence < 0
    ) {
      throw new Error("Existing product ID sequence is invalid.");
    }

    await Counter.updateOne(
      { _id: "product" },
      {
        $setOnInsert: {
          sequence: minimumSequence,
        },
      },
      { upsert: true }
    );

    await Counter.updateOne(
      { _id: "product" },
      {
        $max: {
          sequence: minimumSequence,
        },
      }
    );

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

    if (
      !counter ||
      !Number.isSafeInteger(counter.sequence) ||
      counter.sequence < 1
    ) {
      throw new Error("Unable to generate a valid product ID.");
    }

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
      emoji: "\u{1F4E6}",
      images: [],
      specifications: [],
      collections: [],
      createdBy: new mongoose.Types.ObjectId(admin.id),
      updatedBy: new mongoose.Types.ObjectId(admin.id),
    });

    await product.save();

    return jsonResponse(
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
      201
    );
  } catch (error) {
    console.error(
      "Admin product creation error:",
      error instanceof Error ? error.message : "Unknown error"
    );

    return jsonResponse(
      {
        success: false,
        message: "Unable to create product. Please try again.",
      },
      500
    );
  }
}
