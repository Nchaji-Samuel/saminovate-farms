import { connection, NextRequest, NextResponse } from "next/server";

import { connectDB } from "@/lib/db";
import { Order } from "@/lib/models/Order";
import { clientIp, isSameOrigin } from "@/lib/security";
import { rateLimit } from "@/lib/rateLimit";

const MAX_BODY_SIZE = 4 * 1024;

function jsonResponse(
  data: Record<string, unknown>,
  status = 200,
  retryAfter?: number
) {
  const headers: Record<string, string> = {
    "Cache-Control": "no-store, no-cache, must-revalidate",
    Pragma: "no-cache",
    "X-Content-Type-Options": "nosniff",
  };

  if (retryAfter !== undefined) headers["Retry-After"] = String(retryAfter);

  return NextResponse.json(data, { status, headers });
}

async function readRequestBody(request: NextRequest): Promise<string | null> {
  const contentLength = request.headers.get("content-length");

  if (contentLength) {
    const length = Number(contentLength);
    if (!Number.isSafeInteger(length) || length < 0 || length > MAX_BODY_SIZE) {
      return null;
    }
  }

  if (!request.body) return null;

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

  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(combined);
  } catch {
    return null;
  }
}

function normalizePhone(value: string): string {
  const digits = value.replace(/\D/g, "");

  if (digits.startsWith("233")) return digits;
  if (digits.startsWith("0")) return `233${digits.slice(1)}`;
  if (digits.length === 9) return `233${digits}`;

  return digits;
}

export async function POST(request: NextRequest) {
  await connection();

  try {
    if (!isSameOrigin(request)) {
      return jsonResponse({ success: false, message: "Invalid request." }, 403);
    }

    const limit = rateLimit(
      `customer-order-track:${clientIp(request)}`,
      5,
      60_000
    );

    if (!limit.ok) {
      return jsonResponse(
        { success: false, message: "Too many attempts. Please try again shortly." },
        429,
        limit.retryAfter
      );
    }

    if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) {
      return jsonResponse({ success: false, message: "Invalid request format." }, 415);
    }

    const rawBody = await readRequestBody(request);
    if (rawBody === null) {
      return jsonResponse({ success: false, message: "Invalid or oversized request." }, 400);
    }

    let body: unknown;
    try {
      body = JSON.parse(rawBody);
    } catch {
      return jsonResponse({ success: false, message: "Invalid request data." }, 400);
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return jsonResponse({ success: false, message: "Invalid request data." }, 400);
    }

    const data = body as Record<string, unknown>;

    if (typeof data.phone !== "string") {
      return jsonResponse({ success: false, message: "Enter the phone number used for your order." }, 400);
    }

    const phone = normalizePhone(data.phone);
    const paymentReference =
      typeof data.paymentReference === "string"
        ? data.paymentReference.trim()
        : "";

    if (!/^233\d{9}$/.test(phone)) {
      return jsonResponse({ success: false, message: "Enter a valid Ghana phone number." }, 400);
    }

    if (
      paymentReference &&
      (paymentReference.length < 8 ||
        paymentReference.length > 100 ||
        !/^[a-zA-Z0-9_-]+$/.test(paymentReference))
    ) {
      return jsonResponse({ success: false, message: "Enter a valid payment reference or leave it blank." }, 400);
    }

    await connectDB();

    // Match Ghana phone numbers even when checkout saved spaces or punctuation.
    const localPhone = `0${phone.slice(3)}`;
    const phoneVariants = [phone, localPhone, `+${phone}`];
    const subscriberPattern = phone.slice(3).split("").join("\\D*");
    const phonePattern = `^(?:(?:\\+?2\\D*3\\D*3\\D*)|0\\D*)${subscriberPattern}$`;

    const query: Record<string, unknown> = {
      paymentStatus: "paid",
      $or: [
        { customerPhone: { $in: phoneVariants } },
        { customerPhone: { $regex: phonePattern } },
      ],
    };

    if (paymentReference) query.paymentReference = paymentReference;

    // Physical Order collection only. Data Bundle orders are excluded.
    const foundOrders = await Order.find(query)
      .sort({ createdAt: -1 })
      .limit(10)
      .select(
        "paymentReference items deliveryRegion deliveryDistrict orderStatus paymentStatus trackingLocation estimatedDeliveryAt trackingHistory createdAt"
      )
      .lean();

    if (foundOrders.length === 0) {
      return jsonResponse(
        {
          success: false,
          message: "We could not find a paid physical order matching that phone number. Check the number and try again.",
        },
        404
      );
    }

    const orders = foundOrders.map((order) => ({
      paymentReference: order.paymentReference,
      orderStatus: order.orderStatus,
      items: (order.items ?? []).map((item) => ({
        name: item.name,
        quantity: item.quantity,
      })),
      deliveryRegion: order.deliveryRegion,
      deliveryDistrict: order.deliveryDistrict ?? "",
      trackingLocation: order.trackingLocation ?? "",
      estimatedDeliveryAt: order.estimatedDeliveryAt ?? null,
      trackingHistory: (order.trackingHistory ?? []).map((event) => ({
        type: event.type,
        status: event.status ?? null,
        location: event.location ?? null,
        note: event.note ?? null,
        updatedAt: event.updatedAt,
      })),
      createdAt: order.createdAt,
    }));

    return jsonResponse({ success: true, orders });
  } catch (error) {
    console.error("Customer order tracking error:", error);
    return jsonResponse(
      {
        success: false,
        message: "We could not retrieve your orders right now. Please try again later.",
      },
      500
    );
  }
}