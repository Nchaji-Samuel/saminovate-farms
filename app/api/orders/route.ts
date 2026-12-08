
import {
  connection,
  NextResponse,
} from "next/server";

import { connectDB } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { Order } from "@/lib/models/Order";

function jsonResponse(
  data: Record<string, unknown>,
  status = 200
) {
  return NextResponse.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store, no-cache, must-revalidate",
      Pragma: "no-cache",
      Expires: "0",
    },
  });
}

// Handle requests for the signed-in customer's order history.
export async function GET() {
  // Keep this outside try/catch so Next.js can handle
  // its dynamic rendering signal correctly.
  await connection();

  try {
    // Identify the currently signed-in customer.
    const user = await getCurrentUser();

    // Prevent unauthenticated visitors from accessing order history.
    if (!user) {
      return jsonResponse(
        {
          success: false,
          message: "Please sign in to view your orders.",
        },
        401
      );
    }

    // Connect to the database before retrieving orders.
    await connectDB();

    // Retrieve only this customer's successfully paid orders.
    const orders = await Order.find({
      userId: user.id,
      paymentStatus: "paid",
    })
      .select(
        "items itemsTotal deliveryFee total currency paymentStatus orderStatus paymentReference createdAt paidAt inventoryReviewRequired trackingLocation estimatedDeliveryAt trackingHistory"
      )
      .sort({ createdAt: -1 })
      .limit(30)
      .lean();

    // Return the customer's paid order history.
    return jsonResponse({
      success: true,
      orders,
    });
  } catch (error) {
    console.error(
      "Order history error:",
      error instanceof Error ? error.message : "Unknown error"
    );

    return jsonResponse(
      {
        success: false,
        message: "Unable to retrieve your orders.",
      },
      500
    );
  }
}
