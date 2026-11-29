
import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";

import { rateLimit } from "@/lib/rateLimit";
import { clientIp, isSameOrigin } from "@/lib/security";
import { getCurrentUser } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { Order } from "@/lib/models/Order";
import { Product } from "@/lib/models/Product";
import { verifyPaystackPayment } from "@/lib/paystack";

class OrderStateError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "OrderStateError";
  }
}

export async function POST(request: NextRequest) {
  try {
    if (!isSameOrigin(request)) {
      return NextResponse.json(
        { success: false, message: "Request blocked." },
        { status: 403 }
      );
    }

    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json(
        {
          success: false,
          message: "Please sign in to verify your order.",
        },
        { status: 401 }
      );
    }

    const limit = rateLimit(
      `payment-verify:${user.id}:${clientIp(request)}`,
      10,
      10 * 60 * 1000
    );

    if (!limit.ok) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Too many verification attempts. Please try again later.",
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(limit.retryAfter),
          },
        }
      );
    }

    const reference =
      request.nextUrl.searchParams.get("reference");

    if (
      !reference ||
      reference.length > 100 ||
      !/^SF-[a-f0-9]+$/i.test(reference)
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid payment reference.",
        },
        { status: 400 }
      );
    }

    await connectDB();

    const order = await Order.findOne({
      paymentReference: reference,
      userId: user.id,
      paymentProvider: "paystack",
      currency: "GHS",
    });

    if (!order) {
      return NextResponse.json(
        {
          success: false,
          message: "Order not found.",
        },
        { status: 404 }
      );
    }

    if (order.paymentStatus === "paid") {
      if (order.inventoryReviewRequired) {
        return NextResponse.json({
          success: true,
          paid: true,
          message:
            "Payment confirmed. Your order is being reviewed for stock availability.",
        });
      }

      if (!order.inventoryDeducted) {
        console.error(
          "Paid order has inconsistent inventory status:",
          order._id
        );

        return NextResponse.json(
          {
            success: false,
            paid: true,
            message:
              "Payment was received, but this order requires support review.",
          },
          { status: 409 }
        );
      }

      return NextResponse.json({
        success: true,
        paid: true,
        message: "Payment has already been confirmed.",
      });
    }

    if (
      order.paymentStatus !== "pending" ||
      order.orderStatus !== "pending" ||
      order.inventoryDeducted
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "This order cannot be verified in its current state.",
        },
        { status: 409 }
      );
    }

    const transaction = await verifyPaystackPayment(reference);

    if (transaction.reference !== order.paymentReference) {
      return NextResponse.json(
        {
          success: false,
          message: "Payment reference does not match.",
        },
        { status: 400 }
      );
    }

    const expectedAmount = Math.round(order.total * 100);

    if (
      !Number.isSafeInteger(expectedAmount) ||
      expectedAmount <= 0 ||
      transaction.amount !== expectedAmount ||
      transaction.currency !== order.currency
    ) {
      console.error(
        "Paystack amount or currency mismatch:",
        order._id
      );

      return NextResponse.json(
        {
          success: false,
          message:
            "Payment amount or currency does not match.",
        },
        { status: 400 }
      );
    }

    if (transaction.status !== "success") {
      return NextResponse.json({
        success: false,
        paid: false,
        message: "Payment has not been confirmed yet.",
      });
    }

    if (
      transaction.paid_at &&
      Number.isNaN(Date.parse(transaction.paid_at))
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid payment confirmation date.",
        },
        { status: 400 }
      );
    }

    const paidAt = transaction.paid_at
      ? new Date(transaction.paid_at)
      : new Date();

    const session = await mongoose.startSession();

    let inventoryReviewRequired = false;

    try {
      await session.withTransaction(async () => {
        const currentOrder = await Order.findOne({
          _id: order._id,
          userId: user.id,
          paymentReference: reference,
        }).session(session);

        if (!currentOrder) {
          throw new OrderStateError(
            "Order no longer exists."
          );
        }

        if (currentOrder.paymentStatus === "paid") {
          inventoryReviewRequired =
            currentOrder.inventoryReviewRequired;

          return;
        }

        if (
          currentOrder.paymentStatus !== "pending" ||
          currentOrder.orderStatus !== "pending" ||
          currentOrder.inventoryDeducted
        ) {
          throw new OrderStateError(
            "Order is not eligible for payment confirmation."
          );
        }

        let stockAvailable = true;

        // Attempt all stock deductions within the transaction.
        // If any item is unavailable, the transaction is aborted
        // so partial deductions cannot remain.
        for (const item of currentOrder.items) {
          const result = await Product.updateOne(
            {
              id: item.productId,
              status: "active",
              stock: { $gte: item.quantity },
            },
            {
              $inc: {
                stock: -item.quantity,
              },
            },
            { session }
          );

          if (result.modifiedCount !== 1) {
            stockAvailable = false;
            break;
          }
        }

        if (stockAvailable) {
          currentOrder.paymentStatus = "paid";
          currentOrder.inventoryDeducted = true;
          currentOrder.inventoryReviewRequired = false;
          currentOrder.paidAt = paidAt;

          await currentOrder.save({ session });
        } else {
          // Abort stock changes first; then record the confirmed
          // payment and review flag in a separate database update.
          throw new Error("INVENTORY_REVIEW_REQUIRED");
        }
      });
    } catch (error) {
      if (
        error instanceof Error &&
        error.message === "INVENTORY_REVIEW_REQUIRED"
      ) {
        const updatedOrder = await Order.findOneAndUpdate(
          {
            _id: order._id,
            userId: user.id,
            paymentReference: reference,
            paymentStatus: "pending",
            orderStatus: "pending",
            inventoryDeducted: false,
          },
          {
            $set: {
              paymentStatus: "paid",
              inventoryDeducted: false,
              inventoryReviewRequired: true,
              paidAt,
            },
          },
          { new: true, runValidators: true }
        );

        if (!updatedOrder) {
          throw new OrderStateError(
            "Unable to record payment for inventory review."
          );
        }

        inventoryReviewRequired = true;
      } else {
        throw error;
      }
    } finally {
      await session.endSession();
    }

    if (inventoryReviewRequired) {
      return NextResponse.json({
        success: true,
        paid: true,
        message:
          "Payment confirmed. Your order is being reviewed for stock availability.",
      });
    }

    return NextResponse.json({
      success: true,
      paid: true,
      message: "Payment confirmed successfully.",
    });
  } catch (error) {
    if (error instanceof OrderStateError) {
      console.error(
        "Payment order-state error:",
        error.message
      );

      return NextResponse.json(
        {
          success: false,
          message:
            "This order requires further review. Please contact support.",
        },
        { status: 409 }
      );
    }

    console.error(
      "Payment verification error:",
      error instanceof Error ? error.message : "Unknown error"
    );

    return NextResponse.json(
      {
        success: false,
        message: "Unable to verify payment right now.",
      },
      { status: 500 }
    );
  }
}
