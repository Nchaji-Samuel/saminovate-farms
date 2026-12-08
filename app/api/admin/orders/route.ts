
import {
  connection,
  NextRequest,
  NextResponse,
} from "next/server";

import { connectDB } from "@/lib/db";
import { getAdminUser } from "@/lib/admin";
import { Order } from "@/lib/models/Order";
import { clientIp } from "@/lib/security";
import { rateLimit } from "@/lib/rateLimit";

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

export async function GET(request: NextRequest) {
  // Keep this outside try/catch so Next.js can handle
  // its dynamic rendering signal correctly.
  await connection();

  try {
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

    // Limit repeated requests using the authenticated admin and client IP.
    const ip = clientIp(request);

    const limit = rateLimit(
      `admin-orders:${String(admin.id)}:${ip}`,
      60,
      60 * 1000
    );

    if (!limit.ok) {
      return jsonResponse(
        {
          success: false,
          message: "Too many requests. Please try again shortly.",
        },
        429,
        limit.retryAfter
      );
    }

    // Connect to the database only after authentication and rate limiting.
    await connectDB();

    // Preserve all order statuses for administrator monitoring.
    const orders = await Order.find({})
      .select(
        "userId customerName customerEmail customerPhone deliveryAddress deliveryRegion deliveryDistrict items itemsTotal deliveryFee total currency paymentReference paymentStatus inventoryDeducted inventoryReviewRequired orderStatus createdAt paidAt"
      )
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    return jsonResponse({
      success: true,
      orders,
    });
  } catch (error) {
    console.error(
      "Admin orders error:",
      error instanceof Error ? error.message : "Unknown error"
    );

    return jsonResponse(
      {
        success: false,
        message: "Unable to retrieve orders.",
      },
      500
    );
  }
}
