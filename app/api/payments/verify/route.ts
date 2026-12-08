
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

export async function POST(request: NextRequest) {
  try {
    if (!isSameOrigin(request)) {
      return jsonResponse(
        { success: false, message: "Request blocked." },
        403
      );
    }

    const user = await getCurrentUser();

    if (!user) {
      return jsonResponse(
        {
          success: false,
          message: "Please sign in to verify your order.",
        },
        401
      );
    }

    const limit = rateLimit(
      `payment-verify:${user.id}:${clientIp(request)}`,
      10,
      10 * 60 * 1000
    );

    if (!limit.ok) {
      return jsonResponse(
        {
          success: false,
          message:
            "Too many verification attempts. Please try again later.",
        },
        429,
        {
          "Retry-After": String(limit.retryAfter),
        }
      );
    }

    const reference =
      request.nextUrl.searchParams.get("reference");

    if (
      !reference ||
      !/^SF-[a-f0-9]{24}$/i.test(reference)
    ) {
      return jsonResponse(
        {
          success: false,
          message: "Invalid payment reference.",
        },
        400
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
      return jsonResponse(
        {
          success: false,
          message: "Order not found.",
        },
        404
      );
    }

    // Return a receipt only for an order already confirmed as paid.
    if (order.paymentStatus === "paid") {
      return respondWithConfirmedOrder(order);
    }

    if (
      order.paymentStatus !== "pending" ||
      order.orderStatus !== "pending" ||
      order.inventoryDeducted
    ) {
      return jsonResponse(
        {
          success: false,
          message:
            "This order cannot be verified in its current state.",
        },
        409
      );
    }

    // Independently verify the transaction with Paystack.
    const transaction =
      await verifyPaystackPayment(reference);

    if (transaction.reference !== order.paymentReference) {
      return jsonResponse(
        {
          success: false,
          message: "Payment reference does not match.",
        },
        400
      );
    }

    const expectedAmount = Math.round(order.total * 100);

    if (
      !Number.isFinite(order.total) ||
      !Number.isSafeInteger(expectedAmount) ||
      expectedAmount <= 0 ||
      transaction.amount !== expectedAmount ||
      transaction.currency !== order.currency
    ) {
      console.error(
        "Paystack amount or currency mismatch:",
        order._id
      );

      return jsonResponse(
        {
          success: false,
          message:
            "Payment amount or currency does not match.",
        },
        400
      );
    }

    if (transaction.status !== "success") {
      return jsonResponse({
        success: false,
        paid: false,
        message: "Payment has not been confirmed yet.",
      });
    }

    if (
      transaction.paid_at &&
      Number.isNaN(Date.parse(transaction.paid_at))
    ) {
      return jsonResponse(
        {
          success: false,
          message: "Invalid payment confirmation date.",
        },
        400
      );
    }

    const paidAt = transaction.paid_at
      ? new Date(transaction.paid_at)
      : new Date();

    const session = await mongoose.startSession();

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

        // The webhook or another verification request may have
        // confirmed payment while this request was running.
        if (currentOrder.paymentStatus === "paid") {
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

        // Deduct every item within the same transaction.
        // If any item fails, all stock deductions are rolled back.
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

        if (!stockAvailable) {
          throw new Error("INVENTORY_REVIEW_REQUIRED");
        }

        currentOrder.paymentStatus = "paid";
        currentOrder.inventoryDeducted = true;
        currentOrder.inventoryReviewRequired = false;
        currentOrder.paidAt = paidAt;

        await currentOrder.save({ session });
      });
    } catch (error) {
      if (
        error instanceof Error &&
        error.message === "INVENTORY_REVIEW_REQUIRED"
      ) {
        // The transaction has aborted, so no partial stock
        // deduction remains. Record the confirmed payment and
        // flag the order for administrator review.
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
          {
            new: true,
            runValidators: true,
          }
        );

        if (!updatedOrder) {
          // The webhook may have won the race and already
          // recorded the payment. Do not report a false failure.
          const latestOrder = await Order.findOne({
            _id: order._id,
            userId: user.id,
            paymentReference: reference,
            paymentStatus: "paid",
          });

          if (!latestOrder) {
            throw new OrderStateError(
              "Unable to record payment for inventory review."
            );
          }
        }
      } else {
        throw error;
      }
    } finally {
      await session.endSession();
    }

    // Always read the final saved state before issuing a receipt.
    const confirmedOrder = await Order.findOne({
      _id: order._id,
      userId: user.id,
      paymentReference: reference,
      paymentStatus: "paid",
    });

    if (!confirmedOrder) {
      throw new OrderStateError(
        "Confirmed order could not be retrieved."
      );
    }

    return respondWithConfirmedOrder(confirmedOrder);
  } catch (error) {
    if (error instanceof OrderStateError) {
      console.error(
        "Payment order-state error:",
        error.message
      );

      return jsonResponse(
        {
          success: false,
          message:
            "This order requires further review. Please contact support.",
        },
        409
      );
    }

    console.error(
      "Payment verification error:",
      error instanceof Error
        ? error.message
        : "Unknown error"
    );

    return jsonResponse(
      {
        success: false,
        message: "Unable to verify payment right now.",
      },
      500
    );
  }
}

function respondWithConfirmedOrder(
  order: NonNullable<Awaited<ReturnType<typeof Order.findOne>>>
) {
  if (order.paymentStatus !== "paid") {
    return jsonResponse(
      {
        success: false,
        message: "Payment has not been confirmed.",
      },
      409
    );
  }

  if (
    order.inventoryReviewRequired &&
    order.inventoryDeducted
  ) {
    console.error(
      "Paid order has inconsistent inventory flags:",
      order._id
    );

    return jsonResponse(
      {
        success: false,
        paid: true,
        message:
          "Payment was received, but this order requires support review.",
      },
      409
    );
  }

  if (
    !order.inventoryReviewRequired &&
    !order.inventoryDeducted
  ) {
    console.error(
      "Paid order has no confirmed inventory deduction:",
      order._id
    );

    return jsonResponse(
      {
        success: false,
        paid: true,
        message:
          "Payment was received, but this order requires support review.",
      },
      409
    );
  }

  const inventoryReviewRequired =
    order.inventoryReviewRequired;

  return jsonResponse({
    success: true,
    paid: true,
    message: inventoryReviewRequired
      ? "Payment confirmed. Your order is being reviewed for stock availability."
      : "Payment confirmed successfully.",
    receipt: buildOrderReceipt(order),
  });
}

// Build the customer-facing receipt using saved database data.
// Never expose customerEmail or unnecessary private fields.
function buildOrderReceipt(
  order: NonNullable<Awaited<ReturnType<typeof Order.findOne>>>
) {
  return {
    reference: order.paymentReference,
    paymentStatus: order.paymentStatus,
    orderStatus: order.orderStatus,
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    deliveryAddress: order.deliveryAddress,
    deliveryRegion: order.deliveryRegion,
    deliveryDistrict: order.deliveryDistrict || "",
    items: order.items.map((item) => ({
      productId: item.productId,
      name: item.name,
      unitPrice: item.unitPrice,
      quantity: item.quantity,
      subtotal: item.subtotal,
    })),
    itemsTotal: order.itemsTotal,
    deliveryFee: order.deliveryFee,
    total: order.total,
    currency: order.currency,
    paidAt: order.paidAt?.toISOString() || null,
    createdAt: order.createdAt.toISOString(),
    inventoryReviewRequired:
      order.inventoryReviewRequired,
  };
}
