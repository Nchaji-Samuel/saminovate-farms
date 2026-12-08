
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

const allowedStatuses = [
  "processing",
  "shipped",
  "delivered",
  "cancelled",
] as const;

type OrderStatus = (typeof allowedStatuses)[number];

function jsonResponse(
  data: Record<string, unknown>,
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

  return NextResponse.json(data, {
    status,
    headers,
  });
}

// Read a bounded request body to prevent unlimited memory consumption.
async function readRequestBody(
  request: NextRequest
): Promise<string | null> {
  const contentLength = request.headers.get("content-length");

  if (contentLength !== null) {
    if (!/^\d+$/.test(contentLength)) {
      return null;
    }

    const declaredSize = Number(contentLength);

    if (
      !Number.isSafeInteger(declaredSize) ||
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

      if (done) {
        break;
      }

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

  const body = new Uint8Array(totalSize);
  let offset = 0;

  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }

  try {
    return new TextDecoder("utf-8", {
      fatal: true,
    }).decode(body);
  } catch {
    return null;
  }
}

export async function PATCH(request: NextRequest) {
  try {
    await connection();

    // Reject requests that do not originate from this application.
    if (!isSameOrigin(request)) {
      return jsonResponse(
        {
          success: false,
          message: "Invalid request origin.",
        },
        403
      );
    }

    // Verify administrator authentication.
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

    // Apply rate limiting using the authenticated administrator and client IP.
    const ip = clientIp(request);

    const limit = rateLimit(
      `admin-order-update:${String(admin.id)}:${ip}`,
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

    // Require JSON request bodies.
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

    // Read the request body within the configured size limit.
    const rawBody = await readRequestBody(request);

    if (rawBody === null) {
      return jsonResponse(
        {
          success: false,
          message: "Invalid or oversized request body.",
        },
        413
      );
    }

    let body: unknown;

    try {
      body = JSON.parse(rawBody);
    } catch {
      return jsonResponse(
        {
          success: false,
          message: "Invalid JSON body.",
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

    // Reject unexpected fields instead of silently accepting them.
    const allowedFields = ["orderId", "orderStatus"];

    if (
      Object.keys(data).some(
        (field) => !allowedFields.includes(field)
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

    const orderId = data.orderId;
    const newStatus = data.orderStatus;

    if (
      typeof orderId !== "string" ||
      !/^[a-f0-9]{24}$/i.test(orderId) ||
      !mongoose.isValidObjectId(orderId) ||
      typeof newStatus !== "string" ||
      !allowedStatuses.includes(newStatus as OrderStatus)
    ) {
      return jsonResponse(
        {
          success: false,
          message: "Invalid order ID or status.",
        },
        400
      );
    }

    await connectDB();

    const order = await Order.findById(orderId);

    if (!order) {
      return jsonResponse(
        {
          success: false,
          message: "Order not found.",
        },
        404
      );
    }

    if (order.inventoryReviewRequired === true) {
      return jsonResponse(
        {
          success: false,
          message:
            "This order requires inventory review before its status can be changed.",
        },
        409
      );
    }

    const currentStatus = order.orderStatus;
    const paymentStatus = order.paymentStatus;

    let validTransition = false;

    // Pending -> Processing: payment confirmed and inventory deducted.
    if (
      currentStatus === "pending" &&
      newStatus === "processing" &&
      paymentStatus === "paid" &&
      order.inventoryDeducted === true
    ) {
      validTransition = true;
    }

    // Pending -> Cancelled: payment is not confirmed and inventory was not deducted.
    if (
      currentStatus === "pending" &&
      newStatus === "cancelled" &&
      paymentStatus !== "paid" &&
      order.inventoryDeducted === false
    ) {
      validTransition = true;
    }

    // Processing -> Shipped: payment confirmed and inventory deducted.
    if (
      currentStatus === "processing" &&
      newStatus === "shipped" &&
      paymentStatus === "paid" &&
      order.inventoryDeducted === true
    ) {
      validTransition = true;
    }

    // Shipped -> Delivered: payment confirmed and inventory deducted.
    if (
      currentStatus === "shipped" &&
      newStatus === "delivered" &&
      paymentStatus === "paid" &&
      order.inventoryDeducted === true
    ) {
      validTransition = true;
    }

    if (!validTransition) {
      return jsonResponse(
        {
          success: false,
          message:
            "This status transition is not allowed. Check the payment status, inventory deduction and current order status.",
        },
        409
      );
    }

    // Cancellation must retain inventoryDeducted=false.
    // Other permitted transitions require inventoryDeducted=true.
    const expectedInventoryDeducted =
      newStatus === "cancelled" ? false : true;

    // Use an atomic conditional update to prevent stale requests
    // from overwriting a newer order status.
    const updatedOrder = await Order.findOneAndUpdate(
      {
        _id: order._id,
        orderStatus: currentStatus,
        paymentStatus,
        inventoryDeducted: expectedInventoryDeducted,
        inventoryReviewRequired: { $ne: true },
      },
      {
        $set: {
          orderStatus: newStatus,
        },
      },
      {
        new: true,
        runValidators: true,
      }
    ).select(
      "_id orderStatus paymentStatus inventoryDeducted inventoryReviewRequired"
    );

    if (!updatedOrder) {
      return jsonResponse(
        {
          success: false,
          message:
            "The order changed or requires inventory review. Refresh and try again.",
        },
        409
      );
    }

    return jsonResponse({
      success: true,
      message: "Order status updated successfully.",
      order: {
        id: String(updatedOrder._id),
        orderStatus: updatedOrder.orderStatus,
        paymentStatus: updatedOrder.paymentStatus,
        inventoryDeducted: updatedOrder.inventoryDeducted,
        inventoryReviewRequired:
          updatedOrder.inventoryReviewRequired,
      },
    });
  } catch (error) {
    console.error(
      "Admin order update error:",
      error instanceof Error ? error.message : "Unknown error"
    );

    return jsonResponse(
      {
        success: false,
        message: "Unable to update order status.",
      },
      500
    );
  }
}
