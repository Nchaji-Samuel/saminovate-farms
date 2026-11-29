
import { connection, NextResponse } from "next/server";

import { connectDB } from "@/lib/db";
import { getAdminUser } from "@/lib/admin";
import { Order } from "@/lib/models/Order";

export async function GET() {
  await connection();

  try {
    const admin = await getAdminUser();

    if (!admin) {
      return NextResponse.json(
        {
          success: false,
          message: "Administrator access required.",
        },
        { status: 403 }
      );
    }

    await connectDB();

    const orders = await Order.find({})
      .select(
        "userId customerName customerEmail customerPhone deliveryAddress deliveryRegion deliveryDistrict items itemsTotal deliveryFee total currency paymentReference paymentStatus inventoryDeducted inventoryReviewRequired orderStatus createdAt paidAt"
      )
      .sort({ createdAt: -1 })
      .limit(100)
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
      "Admin orders error:",
      error instanceof Error ? error.message : "Unknown error"
    );

    return NextResponse.json(
      {
        success: false,
        message: "Unable to retrieve orders.",
      },
      { status: 500 }
    );
  }
}
