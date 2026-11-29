
import { connection, NextResponse } from "next/server";

import { connectDB } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { Order } from "@/lib/models/Order";

export async function GET() {
  await connection();

  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json(
        {
          success: false,
          message: "Please sign in to view your orders.",
        },
        { status: 401 }
      );
    }

    await connectDB();

    const orders = await Order.find({
      userId: user.id,
    })
      .select(
        "items itemsTotal deliveryFee total currency paymentStatus orderStatus paymentReference createdAt paidAt"
      )
      .sort({ createdAt: -1 })
      .limit(30)
      .lean();

    return NextResponse.json(
      {
        success: true,
        orders,
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error(
      "Order history error:",
      error instanceof Error ? error.message : "Unknown error"
    );

    return NextResponse.json(
      {
        success: false,
        message: "Unable to retrieve your orders.",
      },
      { status: 500 }
    );
  }
}
