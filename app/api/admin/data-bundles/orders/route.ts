
import {
  connection,
  NextRequest,
  NextResponse,
} from "next/server";

import mongoose from "mongoose";

import { connectDB } from "@/lib/db";
import { getAdminUser } from "@/lib/admin";
import { DataBundleOrder } from "@/lib/models/DataBundleOrder";
import { clientIp, isSameOrigin } from "@/lib/security";
import { rateLimit } from "@/lib/rateLimit";

const VALID_ORDER_STATUSES = [
  "pending",
  "processing",
  "delivered",
  "cancelled",
  "failed",
] as const;

type OrderStatus = (typeof VALID_ORDER_STATUSES)[number];

const MAX_BODY_SIZE = 8 * 1024;

const ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: ["processing", "cancelled", "failed"],
  processing: ["delivered", "cancelled", "failed"],
  delivered: [],
  cancelled: [],
  failed: [],
};

function jsonResponse(
  body: Record<string, unknown>,
  status = 200,
  headers?: HeadersInit
) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store, max-age=0",
      Pragma: "no-cache",
      ...headers,
    },
  });
}

function unauthorizedResponse() {
  return jsonResponse(
    {
      success: false,
      message: "Administrator access required.",
    },
    403
  );
}

async function readRequestJson(
  req: NextRequest
): Promise<{ ok: boolean; value?: unknown }> {
  const contentLength = req.headers.get("content-length");

  if (contentLength !== null) {
    const parsedLength = Number(contentLength);

    if (
      !Number.isSafeInteger(parsedLength) ||
      parsedLength < 0 ||
      parsedLength > MAX_BODY_SIZE
    ) {
      return { ok: false };
    }
  }

  if (!req.body) {
    return { ok: false };
  }

  const reader = req.body.getReader();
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

// GET: Return recent Data Bundle orders to administrators.
export async function GET() {
  try {
    await connection();

    const admin = await getAdminUser();

    if (!admin) {
      return unauthorizedResponse();
    }

    await connectDB();

    const orders = await DataBundleOrder.find({})
      .select(
        [
          "customerName",
          "network",
          "productType",
          "sizeLabel",
          "sizeMB",
          "unitPrice",
          "payerNumber",
          "beneficiaryNumber",
          "total",
          "currency",
          "paymentReference",
          "paymentStatus",
          "orderStatus",
          "inventoryReviewRequired",
          "statusHistory",
          "paidAt",
          "createdAt",
          "updatedAt",
        ].join(" ")
      )
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();

    const serializedOrders = orders.map((order) => ({
      ...order,
      _id: order._id.toString(),
    }));

    return jsonResponse({
      success: true,
      orders: serializedOrders,
    });
  } catch (error) {
    console.error(
      "Admin Data Bundle orders GET error:",
      error instanceof Error ? error.message : "Unknown error"
    );

    return jsonResponse(
      {
        success: false,
        message: "Unable to load Data Bundle orders.",
      },
      500
    );
  }
}

// PATCH: Update the manual Data Bundle fulfilment status.
export async function PATCH(req: NextRequest) {
  try {
    await connection();

    if (!isSameOrigin(req)) {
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
      return unauthorizedResponse();
    }

    const limit = rateLimit(
      `admin-data-bundle-order-update:${admin.id}:${clientIp(req)}`,
      40,
      60_000
    );

    if (!limit.ok) {
      return jsonResponse(
        {
          success: false,
          message: "Too many requests. Please try again.",
        },
        429,
        {
          "Retry-After": String(limit.retryAfter),
        }
      );
    }

    const parsedBody = await readRequestJson(req);

    if (
      !parsedBody.ok ||
      !parsedBody.value ||
      typeof parsedBody.value !== "object" ||
      Array.isArray(parsedBody.value)
    ) {
      return jsonResponse(
        {
          success: false,
          message: "Invalid request body.",
        },
        400
      );
    }

    const data = parsedBody.value as Record<string, unknown>;

    const orderId =
      typeof data.orderId === "string"
        ? data.orderId.trim()
        : "";

    const nextStatus = data.orderStatus;

    const note =
      typeof data.note === "string"
        ? data.note.trim()
        : "";

    if (!/^[a-f0-9]{24}$/i.test(orderId)) {
      return jsonResponse(
        {
          success: false,
          message: "Invalid order identifier.",
        },
        400
      );
    }

    if (
      typeof nextStatus !== "string" ||
      !VALID_ORDER_STATUSES.includes(
        nextStatus as OrderStatus
      )
    ) {
      return jsonResponse(
        {
          success: false,
          message: "Invalid order status.",
        },
        400
      );
    }

    if (nextStatus === "delivered" && !note) {
      return jsonResponse(
        {
          success: false,
          message:
            "A delivery confirmation note is required before marking this order delivered.",
        },
        400
      );
    }

    if (note.length > 300) {
      return jsonResponse(
        {
          success: false,
          message: "The administrator note is too long.",
        },
        400
      );
    }

    await connectDB();

    const order = await DataBundleOrder.findById(orderId);

    if (!order) {
      return jsonResponse(
        {
          success: false,
          message: "Data Bundle order not found.",
        },
        404
      );
    }

    // Never allow fulfilment of an unconfirmed payment.
    if (order.paymentStatus !== "paid") {
      return jsonResponse(
        {
          success: false,
          message:
            "This order cannot be processed until payment is confirmed.",
        },
        409
      );
    }

    const validatedStatus = nextStatus as OrderStatus;

    if (order.orderStatus === validatedStatus) {
      return jsonResponse({
        success: true,
        message: "The order already has this status.",
        order: {
          _id: order._id.toString(),
          orderStatus: order.orderStatus,
        },
      });
    }

    const allowedNextStatuses =
      ALLOWED_TRANSITIONS[order.orderStatus as OrderStatus] ?? [];

    if (!allowedNextStatuses.includes(validatedStatus)) {
      return jsonResponse(
        {
          success: false,
          message:
            "This order status transition is not permitted.",
        },
        409
      );
    }

    const historyEntry: {
      status: string;
      changedAt: Date;
      changedBy?: mongoose.Types.ObjectId;
      note?: string;
    } = {
      status: validatedStatus,
      changedAt: new Date(),
    };

    if (mongoose.Types.ObjectId.isValid(admin.id)) {
      historyEntry.changedBy = new mongoose.Types.ObjectId(
        admin.id
      );
    }

    if (note) {
      historyEntry.note = note;
    }

    // Atomically update only if the order still has the status
    // we originally read. This prevents concurrent updates from
    // overwriting each other or creating duplicate history.
    const updatedOrder = await DataBundleOrder.findOneAndUpdate(
      {
        _id: order._id,
        paymentStatus: "paid",
        orderStatus: order.orderStatus,
      },
      {
        $set: {
          orderStatus: validatedStatus,
        },
        $push: {
          statusHistory: historyEntry,
        },
      },
      {
        new: true,
        runValidators: true,
      }
    );

    if (!updatedOrder) {
      return jsonResponse(
        {
          success: false,
          message:
            "The order was changed by another request. Refresh and try again.",
        },
        409
      );
    }

    return jsonResponse({
      success: true,
      message: "Data Bundle order status updated successfully.",
      order: {
        _id: updatedOrder._id.toString(),
        orderStatus: updatedOrder.orderStatus,
        paymentStatus: updatedOrder.paymentStatus,
        statusHistory: updatedOrder.statusHistory,
      },
    });
  } catch (error) {
    console.error(
      "Admin Data Bundle orders PATCH error:",
      error instanceof Error ? error.message : "Unknown error"
    );

    return jsonResponse(
      {
        success: false,
        message: "Unable to update the Data Bundle order.",
      },
      500
    );
  }
}
