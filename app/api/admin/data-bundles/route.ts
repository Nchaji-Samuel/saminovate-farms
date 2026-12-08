
import {
  connection,
  NextRequest,
  NextResponse,
} from "next/server";

import mongoose from "mongoose";

import { connectDB } from "@/lib/db";
import { getAdminUser } from "@/lib/admin";
import { DataPlan } from "@/lib/models/DataPlan";
import { NetworkSetting } from "@/lib/models/NetworkSetting";
import { isSameOrigin, clientIp } from "@/lib/security";
import { rateLimit } from "@/lib/rateLimit";

const VALID_NETWORKS = [
  "mtn",
  "telecel",
  "airteltigo",
] as const;

type SupportedNetwork =
  (typeof VALID_NETWORKS)[number];

const VALID_PRODUCT_TYPES = [
  "standard",
  "ishare",
  "bigtime",
] as const;

type ProductType =
  (typeof VALID_PRODUCT_TYPES)[number];

const MAX_BODY_SIZE = 12 * 1024;

function jsonResponse(
  body: Record<string, unknown>,
  status = 200
) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store, no-cache, must-revalidate",
      Pragma: "no-cache",
      Expires: "0",
    },
  });
}

function isRecord(
  value: unknown
): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function isValidProductType(
  value: unknown
): value is ProductType {
  return (
    typeof value === "string" &&
    VALID_PRODUCT_TYPES.includes(value as ProductType)
  );
}

function isValidNetwork(
  value: unknown
): value is SupportedNetwork {
  return (
    typeof value === "string" &&
    VALID_NETWORKS.includes(value as SupportedNetwork)
  );
}

function isValidObjectId(value: string): boolean {
  return /^[a-f\d]{24}$/i.test(value);
}

function getAdminObjectId(
  adminId: string
): mongoose.Types.ObjectId {
  return new mongoose.Types.ObjectId(adminId);
}

function isProductTypeCompatible(
  network: SupportedNetwork,
  productType: ProductType
): boolean {
  if (network === "mtn" || network === "telecel") {
    return productType === "standard";
  }

  // Preserve AirtelTigo standard plans for legacy compatibility.
  return (
    productType === "standard" ||
    productType === "ishare" ||
    productType === "bigtime"
  );
}

function parsePositiveMoney(
  value: unknown
): number | null {
  if (
    typeof value !== "number" &&
    typeof value !== "string"
  ) {
    return null;
  }

  if (
    typeof value === "string" &&
    !/^\d+(?:\.\d{1,2})?$/.test(value.trim())
  ) {
    return null;
  }

  const parsed = Number(value);

  if (
    !Number.isFinite(parsed) ||
    parsed <= 0 ||
    !Number.isSafeInteger(Math.round(parsed * 100))
  ) {
    return null;
  }

  return Number(parsed.toFixed(2));
}

function parsePositiveInteger(
  value: unknown
): number | null {
  if (
    typeof value !== "number" &&
    typeof value !== "string"
  ) {
    return null;
  }

  if (
    typeof value === "string" &&
    !/^\d+$/.test(value.trim())
  ) {
    return null;
  }

  const parsed = Number(value);

  if (
    !Number.isSafeInteger(parsed) ||
    parsed < 1
  ) {
    return null;
  }

  return parsed;
}

function parseStock(
  value: unknown
): number | null | undefined {
  if (value === undefined) return undefined;

  if (value === null || value === "") {
    return null;
  }

  if (
    typeof value !== "number" &&
    typeof value !== "string"
  ) {
    return undefined;
  }

  if (
    typeof value === "string" &&
    !/^\d+$/.test(value.trim())
  ) {
    return undefined;
  }

  const parsed = Number(value);

  if (
    !Number.isSafeInteger(parsed) ||
    parsed < 0
  ) {
    return undefined;
  }

  return parsed;
}

async function readJsonBody(
  request: NextRequest
): Promise<{
  ok: boolean;
  value?: unknown;
}> {
  const contentLength =
    request.headers.get("content-length");

  if (contentLength !== null) {
    const length = Number(contentLength);

    if (
      !Number.isSafeInteger(length) ||
      length < 0 ||
      length > MAX_BODY_SIZE
    ) {
      return { ok: false };
    }
  }

  if (!request.body) {
    return { ok: false };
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
        return { ok: false };
      }

      chunks.push(value);
    }

    const combined = new Uint8Array(totalSize);
    let offset = 0;

    for (const chunk of chunks) {
      combined.set(chunk, offset);
      offset += chunk.byteLength;
    }

    const decoded = new TextDecoder("utf-8", {
      fatal: true,
    }).decode(combined);

    return {
      ok: true,
      value: JSON.parse(decoded),
    };
  } catch {
    return { ok: false };
  } finally {
    reader.releaseLock();
  }
}

async function authorizeAdmin(
  request: NextRequest,
  action: string,
  maximum: number
) {
  if (!isSameOrigin(request)) {
    return {
      admin: null,
      response: jsonResponse(
        {
          success: false,
          message: "Invalid request origin.",
        },
        403
      ),
    };
  }

  const admin = await getAdminUser();

  if (!admin) {
    return {
      admin: null,
      response: jsonResponse(
        {
          success: false,
          message: "Administrator access required.",
        },
        403
      ),
    };
  }

  const ipAddress = clientIp(request);

  const limit = rateLimit(
    `admin-data-bundles:${action}:${admin.id}:${ipAddress}`,
    maximum,
    60_000
  );

  if (!limit.ok) {
    return {
      admin: null,
      response: NextResponse.json(
        {
          success: false,
          message: "Too many requests. Please try again shortly.",
        },
        {
          status: 429,
          headers: {
            "Cache-Control": "no-store",
            "Retry-After": String(limit.retryAfter),
          },
        }
      ),
    };
  }

  return {
    admin,
    response: null,
  };
}

// Retrieve all networks and plans for the administrator.
export async function GET() {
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

    await connectDB();

    const networks = await NetworkSetting.find({})
      .sort({ _id: 1 })
      .lean();

    const plans = await DataPlan.find({})
      .sort({
        network: 1,
        productType: 1,
        sizeMB: 1,
      })
      .lean();

    return jsonResponse({
      success: true,
      networks: networks.map((network) => ({
        ...network,
        _id: String(network._id),
      })),
      plans: plans.map((plan) => ({
        ...plan,
        _id: String(plan._id),
      })),
    });
  } catch (error) {
    console.error(
      "Admin Data Bundles retrieval error:",
      error instanceof Error
        ? error.message
        : "Unknown error"
    );

    return jsonResponse(
      {
        success: false,
        message:
          "Unable to retrieve Data Bundles management data.",
      },
      500
    );
  }
}

// Create a new data plan.
export async function POST(req: NextRequest) {
  await connection();

  try {
    const authorization = await authorizeAdmin(
      req,
      "create",
      20
    );

    if (authorization.response) {
      return authorization.response;
    }

    const admin = authorization.admin!;

    const contentType =
      req.headers.get("content-type") || "";

    if (
      !contentType
        .toLowerCase()
        .startsWith("application/json")
    ) {
      return jsonResponse(
        {
          success: false,
          message: "A JSON request body is required.",
        },
        415
      );
    }

    const parsed = await readJsonBody(req);

    if (!parsed.ok || !isRecord(parsed.value)) {
      return jsonResponse(
        {
          success: false,
          message: "Invalid request data.",
        },
        400
      );
    }

    const body = parsed.value;

    const allowedFields = new Set([
      "network",
      "productType",
      "sizeLabel",
      "sizeMB",
      "price",
      "stock",
      "available",
      "enabled",
    ]);

    if (
      Object.keys(body).some(
        (key) => !allowedFields.has(key)
      )
    ) {
      return jsonResponse(
        {
          success: false,
          message: "Unexpected request fields.",
        },
        400
      );
    }

    const networkInput =
      typeof body.network === "string"
        ? body.network.trim().toLowerCase()
        : "";

    if (!isValidNetwork(networkInput)) {
      return jsonResponse(
        {
          success: false,
          message: "Select a valid network.",
        },
        400
      );
    }

    const network = networkInput;

    const productTypeInput =
      body.productType ?? "standard";

    if (!isValidProductType(productTypeInput)) {
      return jsonResponse(
        {
          success: false,
          message: "Select a valid data bundle category.",
        },
        400
      );
    }

    const productType = productTypeInput;

    if (
      !isProductTypeCompatible(network, productType)
    ) {
      return jsonResponse(
        {
          success: false,
          message:
            "This data bundle category is not valid for the selected network.",
        },
        400
      );
    }

    const sizeLabel =
      typeof body.sizeLabel === "string"
        ? body.sizeLabel.trim()
        : "";

    const sizeMB = parsePositiveInteger(body.sizeMB);
    const price = parsePositiveMoney(body.price);

    if (
      !sizeLabel ||
      sizeLabel.length > 20 ||
      sizeMB === null ||
      price === null
    ) {
      return jsonResponse(
        {
          success: false,
          message: "Enter a valid plan size and price.",
        },
        400
      );
    }

    if (
      body.available !== undefined &&
      typeof body.available !== "boolean"
    ) {
      return jsonResponse(
        {
          success: false,
          message: "Availability must be true or false.",
        },
        400
      );
    }

    if (
      body.enabled !== undefined &&
      typeof body.enabled !== "boolean"
    ) {
      return jsonResponse(
        {
          success: false,
          message: "Enabled must be true or false.",
        },
        400
      );
    }

    const stock = parseStock(body.stock);

    if (
      body.stock !== undefined &&
      stock === undefined
    ) {
      return jsonResponse(
        {
          success: false,
          message:
            "Stock must be null or a non-negative whole number.",
        },
        400
      );
    }

    await connectDB();

    const networkSetting = await NetworkSetting.findById(
      network
    )
      .select("enabled")
      .lean();

    if (
      !networkSetting ||
      networkSetting.enabled !== true
    ) {
      return jsonResponse(
        {
          success: false,
          message:
            "This network is not configured or enabled.",
        },
        400
      );
    }

    const plan = await DataPlan.create({
      network,
      productType,
      sizeLabel,
      sizeMB,
      price,
      stock: stock === undefined ? null : stock,
      available: body.available ?? true,
      enabled: body.enabled ?? true,
      createdBy: getAdminObjectId(admin.id),
      updatedBy: getAdminObjectId(admin.id),
    });

    return jsonResponse(
      {
        success: true,
        message: "Data plan created successfully.",
        plan: {
          ...plan.toObject(),
          _id: String(plan._id),
        },
      },
      201
    );
  } catch (error) {
    console.error(
      "Admin Data Plan creation error:",
      error instanceof Error
        ? error.message
        : "Unknown error"
    );

    return jsonResponse(
      {
        success: false,
        message: "Unable to create the data plan.",
      },
      500
    );
  }
}

// Update an existing plan or network storefront settings.
export async function PATCH(req: NextRequest) {
  await connection();

  try {
    const authorization = await authorizeAdmin(
      req,
      "update",
      40
    );

    if (authorization.response) {
      return authorization.response;
    }

    const admin = authorization.admin!;

    const contentType =
      req.headers.get("content-type") || "";

    if (
      !contentType
        .toLowerCase()
        .startsWith("application/json")
    ) {
      return jsonResponse(
        {
          success: false,
          message: "A JSON request body is required.",
        },
        415
      );
    }

    const parsed = await readJsonBody(req);

    if (!parsed.ok || !isRecord(parsed.value)) {
      return jsonResponse(
        {
          success: false,
          message: "Invalid request data.",
        },
        400
      );
    }

    const body = parsed.value;

    await connectDB();

    // Network settings update.
    if (body.type === "network") {
      const network =
        typeof body.network === "string"
          ? body.network.trim().toLowerCase()
          : "";

      if (!isValidNetwork(network)) {
        return jsonResponse(
          {
            success: false,
            message: "Select a valid network.",
          },
          400
        );
      }

      const allowedFields = new Set([
        "type",
        "network",
        "enabled",
        "displayName",
        "logoUrl",
      ]);

      if (
        Object.keys(body).some(
          (key) => !allowedFields.has(key)
        )
      ) {
        return jsonResponse(
          {
            success: false,
            message: "Unexpected network update fields.",
          },
          400
        );
      }

      const updates: Record<string, unknown> = {};

      if (body.enabled !== undefined) {
        if (typeof body.enabled !== "boolean") {
          return jsonResponse(
            {
              success: false,
              message: "Enabled must be true or false.",
            },
            400
          );
        }

        updates.enabled = body.enabled;
      }

      if (body.displayName !== undefined) {
        if (typeof body.displayName !== "string") {
          return jsonResponse(
            {
              success: false,
              message: "Enter a valid network display name.",
            },
            400
          );
        }

        const displayName = body.displayName.trim();

        if (
          !displayName ||
          displayName.length > 50
        ) {
          return jsonResponse(
            {
              success: false,
              message: "Enter a valid network display name.",
            },
            400
          );
        }

        updates.displayName = displayName;
      }

      if (body.logoUrl !== undefined) {
        if (typeof body.logoUrl !== "string") {
          return jsonResponse(
            {
              success: false,
              message: "Enter a valid HTTPS logo URL.",
            },
            400
          );
        }

        const logoUrl = body.logoUrl.trim();

        if (logoUrl) {
          try {
            const parsedLogoUrl = new URL(logoUrl);

            if (
              parsedLogoUrl.protocol !== "https:" ||
              parsedLogoUrl.username ||
              parsedLogoUrl.password ||
              logoUrl.length > 2000
            ) {
              throw new Error("Invalid logo URL.");
            }
          } catch {
            return jsonResponse(
              {
                success: false,
                message: "Enter a valid HTTPS logo URL.",
              },
              400
            );
          }
        }

        updates.logoUrl = logoUrl;
      }

      if (Object.keys(updates).length === 0) {
        return jsonResponse(
          {
            success: false,
            message: "No valid network changes were supplied.",
          },
          400
        );
      }

      const updatedNetwork =
        await NetworkSetting.findByIdAndUpdate(
          network,
          { $set: updates },
          {
            new: true,
            runValidators: true,
          }
        ).lean();

      if (!updatedNetwork) {
        return jsonResponse(
          {
            success: false,
            message: "Network setting not found.",
          },
          404
        );
      }

      return jsonResponse({
        success: true,
        message: "Network settings updated successfully.",
        network: {
          ...updatedNetwork,
          _id: String(updatedNetwork._id),
        },
      });
    }

    // Plan update.
    if (body.type !== "plan") {
      return jsonResponse(
        {
          success: false,
          message: "Invalid update type.",
        },
        400
      );
    }

    if (
      typeof body.id !== "string" ||
      !isValidObjectId(body.id)
    ) {
      return jsonResponse(
        {
          success: false,
          message: "A valid plan identifier is required.",
        },
        400
      );
    }

    const allowedFields = new Set([
      "type",
      "id",
      "sizeLabel",
      "sizeMB",
      "price",
      "productType",
      "available",
      "enabled",
      "stock",
    ]);

    if (
      Object.keys(body).some(
        (key) => !allowedFields.has(key)
      )
    ) {
      return jsonResponse(
        {
          success: false,
          message: "Unexpected plan update fields.",
        },
        400
      );
    }

    const existingPlan = await DataPlan.findById(body.id)
      .select("network")
      .lean();

    if (!existingPlan) {
      return jsonResponse(
        {
          success: false,
          message: "Data plan not found.",
        },
        404
      );
    }

    if (!isValidNetwork(existingPlan.network)) {
      return jsonResponse(
        {
          success: false,
          message: "The plan has an unsupported network.",
        },
        400
      );
    }

    const existingNetwork = existingPlan.network;

    const updates: Record<string, unknown> = {};

    if (body.sizeLabel !== undefined) {
      if (
        typeof body.sizeLabel !== "string" ||
        !body.sizeLabel.trim() ||
        body.sizeLabel.trim().length > 20
      ) {
        return jsonResponse(
          {
            success: false,
            message: "Enter a valid plan label.",
          },
          400
        );
      }

      updates.sizeLabel = body.sizeLabel.trim();
    }

    if (body.sizeMB !== undefined) {
      const sizeMB = parsePositiveInteger(body.sizeMB);

      if (sizeMB === null) {
        return jsonResponse(
          {
            success: false,
            message: "Enter a valid plan size.",
          },
          400
        );
      }

      updates.sizeMB = sizeMB;
    }

    if (body.price !== undefined) {
      const price = parsePositiveMoney(body.price);

      if (price === null) {
        return jsonResponse(
          {
            success: false,
            message: "Enter a valid plan price.",
          },
          400
        );
      }

      updates.price = price;
    }

    if (body.productType !== undefined) {
      if (!isValidProductType(body.productType)) {
        return jsonResponse(
          {
            success: false,
            message: "Select a valid data bundle category.",
          },
          400
        );
      }

      if (
        !isProductTypeCompatible(
          existingNetwork,
          body.productType
        )
      ) {
        return jsonResponse(
          {
            success: false,
            message:
              "This data bundle category is not valid for the selected network.",
          },
          400
        );
      }

      updates.productType = body.productType;
    }

    if (body.available !== undefined) {
      if (typeof body.available !== "boolean") {
        return jsonResponse(
          {
            success: false,
            message: "Availability must be true or false.",
          },
          400
        );
      }

      updates.available = body.available;
    }

    if (body.enabled !== undefined) {
      if (typeof body.enabled !== "boolean") {
        return jsonResponse(
          {
            success: false,
            message: "Enabled must be true or false.",
          },
          400
        );
      }

      updates.enabled = body.enabled;
    }

    if (body.stock !== undefined) {
      const stock = parseStock(body.stock);

      if (stock === undefined) {
        return jsonResponse(
          {
            success: false,
            message:
              "Stock must be null or a non-negative whole number.",
          },
          400
        );
      }

      updates.stock = stock;
    }

    if (Object.keys(updates).length === 0) {
      return jsonResponse(
        {
          success: false,
          message: "No valid plan changes were supplied.",
        },
        400
      );
    }

    updates.updatedBy = getAdminObjectId(admin.id);

    const updatedPlan = await DataPlan.findByIdAndUpdate(
      body.id,
      { $set: updates },
      {
        new: true,
        runValidators: true,
      }
    ).lean();

    if (!updatedPlan) {
      return jsonResponse(
        {
          success: false,
          message: "Data plan not found.",
        },
        404
      );
    }

    return jsonResponse({
      success: true,
      message: "Data plan updated successfully.",
      plan: {
        ...updatedPlan,
        _id: String(updatedPlan._id),
      },
    });
  } catch (error) {
    console.error(
      "Admin Data Bundles update error:",
      error instanceof Error
        ? error.message
        : "Unknown error"
    );

    return jsonResponse(
      {
        success: false,
        message: "Unable to update Data Bundles settings.",
      },
      500
    );
  }
}
