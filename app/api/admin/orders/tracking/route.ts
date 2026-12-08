import mongoose from "mongoose";
import {
  connection,
  NextRequest,
  NextResponse,
} from "next/server";

import { connectDB } from "@/lib/db";
import { getAdminUser } from "@/lib/admin";
import { Order } from "@/lib/models/Order";
import { clientIp, isSameOrigin } from "@/lib/security";
import { rateLimit } from "@/lib/rateLimit";

const MAX_BODY_SIZE = 8 * 1024;

function jsonResponse(
  data: Record<string, unknown>,
  status = 200,
  retryAfter?: number
) {
  const headers = new Headers({
    "Cache-Control": "no-store, no-cache, must-revalidate",
    Pragma: "no-cache",
    "X-Content-Type-Options": "nosniff",
  });

  if (retryAfter !== undefined) {
    headers.set("Retry-After", String(retryAfter));
  }

  return NextResponse.json(data, { status, headers });
}

async function readRequestBody(
  request: NextRequest
): Promise<string | null> {
  const contentLength = request.headers.get("content-length");

  if (contentLength !== null) {
    const declaredSize = Number(contentLength);

    if (
      !Number.isSafeInteger(declaredSize) ||
      declaredSize < 0 ||
      declaredSize > MAX_BODY_SIZE
    ) {
      return null;
    }
  }

  if (!request.body) {
    return null;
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
        return null;
      }

      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const combined = new Uint8Array(totalSize);
  let offset = 0;

  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return new TextDecoder("utf-8", { fatal: true }).decode(combined);
}

export async function PATCH(request: NextRequest) {
  try {
    await connection();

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

    const ip = clientIp(request);

    const limit = rateLimit(
      `admin-order-tracking:${String(admin.id)}:${ip}`,
      20,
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

    const contentType = request.headers
      .get("content-type")
      ?.split(";")[0]
      .trim()
      .toLowerCase();

    if (contentType !== "application/json") {
      return jsonResponse(
        {
          success: false,
          message: "Content-Type must be application/json.",
        },
        415
      );
    }

    const rawBody = await readRequestBody(request);

    if (rawBody === null) {
      return jsonResponse(
        { success: false, message: "Request body is too large or invalid." },
        413
      );
    }

    let body: unknown;

    try {
      body = JSON.parse(rawBody);
    } catch {
      return jsonResponse(
        { success: false, message: "Invalid JSON request body." },
        400
      );
    }

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body)
    ) {
      return jsonResponse(
        { success: false, message: "Invalid request body." },
        400
      );
    }

    const data = body as Record<string, unknown>;
    const allowedFields = [
      "orderId",
      "location",
      "estimatedDeliveryAt",
      "note",
    ];

    if (Object.keys(data).some((key) => !allowedFields.includes(key))) {
      return jsonResponse(
        { success: false, message: "Unexpected request fields." },
        400
      );
    }

    const { orderId, location, estimatedDeliveryAt, note } = data;

    if (
      typeof orderId !== "string" ||
      !mongoose.isValidObjectId(orderId)
    ) {
      return jsonResponse(
        { success: false, message: "Invalid order reference." },
        400
      );
    }

    if (
      typeof location !== "string" ||
      location.trim().length === 0 ||
      location.trim().length > 120
    ) {
      return jsonResponse(
        {
          success: false,
          message: "Enter a delivery location of up to 120 characters.",
        },
        400
      );
    }

    if (
      estimatedDeliveryAt !== null &&
      typeof estimatedDeliveryAt !== "string"
    ) {
      return jsonResponse(
        { success: false, message: "Invalid estimated delivery date." },
        400
      );
    }

    let estimatedDate: Date | null = null;

    if (typeof estimatedDeliveryAt === "string" && estimatedDeliveryAt !== "") {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(estimatedDeliveryAt)) {
        return jsonResponse(
          { success: false, message: "Use a valid delivery date." },
          400
        );
      }

      estimatedDate = new Date(`${estimatedDeliveryAt}T23:59:59.999Z`);

      if (
        Number.isNaN(estimatedDate.getTime()) ||
        estimatedDate.toISOString().slice(0, 10) !== estimatedDeliveryAt
      ) {
        return jsonResponse(
          { success: false, message: "Use a valid delivery date." },
          400
        );
      }
    }

    if (
      note !== undefined &&
      (typeof note !== "string" || note.trim().length > 300)
    ) {
      return jsonResponse(
        {
          success: false,
          message: "The tracking note must be 300 characters or fewer.",
        },
        400
      );
    }

    const cleanLocation = location.trim();
    const cleanNote =
      typeof note === "string" ? note.trim() : "";

    await connectDB();

    const updatedOrder = await Order.findOneAndUpdate(
      {
        _id: orderId,
        paymentStatus: "paid",
        orderStatus: { $in: ["processing", "shipped"] },
        inventoryReviewRequired: { $ne: true },
      },
      {
        $set: {
          trackingLocation: cleanLocation,
          estimatedDeliveryAt: estimatedDate,
        },
        $push: {
          trackingHistory: {
            type: "location",
            location: cleanLocation,
            ...(cleanNote ? { note: cleanNote } : {}),
            updatedAt: new Date(),
            updatedBy: String(admin.id),
          },
        },
      },
      {
        new: true,
        runValidators: true,
      }
    )
      .select(
        "paymentReference orderStatus trackingLocation estimatedDeliveryAt trackingHistory"
      )
      .lean();

    if (!updatedOrder) {
      return jsonResponse(
        {
          success: false,
          message:
            "This order cannot be updated. It must be paid, approved for fulfilment, and processing or shipped.",
        },
        409
      );
    }

    return jsonResponse({
      success: true,
      message: "Delivery tracking updated successfully.",
      tracking: {
        location: updatedOrder.trackingLocation ?? "",
        estimatedDeliveryAt: updatedOrder.estimatedDeliveryAt ?? null,
        history: updatedOrder.trackingHistory ?? [],
      },
    });
  } catch (error) {
    console.error("Admin order tracking update failed:", error);

    return jsonResponse(
      {
        success: false,
        message: "Unable to update delivery tracking. Please try again.",
      },
      500
    );
  }
}
