import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";

import { connectDB } from "@/lib/db";
import { getAdminUser } from "@/lib/admin";
import { Order } from "@/lib/models/Order";
import { isSameOrigin } from "@/lib/security";
import { rateLimit } from "@/lib/rateLimit";

const allowedStatuses = [
  "processing",
  "shipped",
  "delivered",
  "cancelled",
] as const;

type OrderStatus = (typeof allowedStatuses)[number];

export async function PATCH(request: NextRequest) {
  try {
    if (!isSameOrigin(request)) {
      return NextResponse.json(
        { success: false, message: "Invalid request origin." },
        { status: 403 }
      );
    }

    const admin = await getAdminUser();

    if (!admin) {
      return NextResponse.json(
        { success: false, message: "Administrator access required." },
        { status: 403 }
      );
    }

    const limit = rateLimit(
      `admin-order-update:${admin.id}`,
      20,
      60_000
    );

    if (!limit.ok) {
      return NextResponse.json(
        {
          success: false,
          message: "Too many requests. Please try again later.",
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(limit.retryAfter),
          },
        }
      );
    }

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, message: "Invalid JSON body." },
        { status: 400 }
      );
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { success: false, message: "Invalid request data." },
        { status: 400 }
      );
    }

    const data = body as Record<string, unknown>;
    const orderId = data.orderId;
    const newStatus = data.orderStatus;

    if (
      typeof orderId !== "string" ||
      !mongoose.isValidObjectId(orderId) ||
      typeof newStatus !== "string" ||
      !allowedStatuses.includes(newStatus as OrderStatus)
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid order ID or status." },
        { status: 400 }
      );
    }

    await connectDB();

    const order = await Order.findById(orderId);

    if (!order) {
      return NextResponse.json(
        { success: false, message: "Order not found." },
        { status: 404 }
      );
    }

    if (order.inventoryReviewRequired === true) {
      return NextResponse.json(
        {
          success: false,
          message:
            "This order requires inventory review before its status can be changed.",
        },
        { status: 409 }
      );
    }

    const currentStatus = order.orderStatus;
    const paymentStatus = order.paymentStatus;

    let validTransition = false;

    if (
      currentStatus === "pending" &&
      newStatus === "processing" &&
      paymentStatus === "paid" &&
      order.inventoryDeducted === true
    ) {
      validTransition = true;
    }

    if (
      currentStatus === "pending" &&
      newStatus === "cancelled" &&
      paymentStatus !== "paid" &&
      order.inventoryDeducted === false
    ) {
      validTransition = true;
    }

    if (
      currentStatus === "processing" &&
      newStatus === "shipped" &&
      paymentStatus === "paid" &&
      order.inventoryDeducted === true
    ) {
      validTransition = true;
    }

    if (
      currentStatus === "shipped" &&
      newStatus === "delivered" &&
      paymentStatus === "paid" &&
      order.inventoryDeducted === true
    ) {
      validTransition = true;
    }

    if (!validTransition) {
      return NextResponse.json(
        {
          success: false,
          message:
            "This status transition is not allowed. Check the payment status, inventory deduction and current order status.",
        },
        { status: 409 }
      );
    }

    const updatedOrder = await Order.findOneAndUpdate(
      {
        _id: order._id,
        orderStatus: currentStatus,
        paymentStatus,
        inventoryDeducted: true,
        inventoryReviewRequired: false,
      },
      {
        $set: { orderStatus: newStatus },
      },
      {
        new: true,
        runValidators: true,
      }
    ).select(
      "_id orderStatus paymentStatus inventoryDeducted inventoryReviewRequired"
    );

    if (!updatedOrder) {
      return NextResponse.json(
        {
          success: false,
          message:
            "The order changed or requires inventory review. Refresh and try again.",
        },
        { status: 409 }
      );
    }

    return NextResponse.json(
      {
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
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error(
      "Admin order update error:",
      error instanceof Error ? error.message : "Unknown error"
    );

    return NextResponse.json(
      {
        success: false,
        message: "Unable to update order status.",
      },
      { status: 500 }
    );
  }
}
