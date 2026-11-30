
import { createHmac, timingSafeEqual } from "node:crypto";
import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";

import { connectDB } from "@/lib/db";
import { Order } from "@/lib/models/Order";
import { Product } from "@/lib/models/Product";
import { verifyPaystackPayment } from "@/lib/paystack";


class InventoryReviewError extends Error {}

export async function POST(request: NextRequest) {
  try {
    const secretKey = process.env.PAYSTACK_SECRET_KEY;
    const signature = request.headers.get("x-paystack-signature");

    if (!secretKey || !signature || !/^[a-f0-9]{128}$/i.test(signature)) {
      return NextResponse.json({ message: "Unauthorized." }, { status: 401 });
    }

    const rawBody = await request.text();

    const expectedSignature = createHmac("sha512", secretKey)
      .update(rawBody)
      .digest("hex");

    const supplied = Buffer.from(signature, "hex");
    const expected = Buffer.from(expectedSignature, "hex");

    if (
      supplied.length !== expected.length ||
      !timingSafeEqual(supplied, expected)
    ) {
      return NextResponse.json({ message: "Invalid signature." }, { status: 401 });
    }

    const event = JSON.parse(rawBody) as {
      event?: string;
      data?: { reference?: string };
    };

    if (event.event !== "charge.success") {
      return NextResponse.json({ received: true });
    }

    const reference = event.data?.reference;

    if (!reference || !/^SF-[a-f0-9]+$/i.test(reference)) {
      return NextResponse.json({ message: "Invalid reference." }, { status: 400 });
    }

    await connectDB();

    const order = await Order.findOne({
      paymentReference: reference,
      paymentProvider: "paystack",
      currency: "GHS",
    });

    if (!order) {
      console.error("Paystack webhook: order not found.", reference);
      return NextResponse.json({ received: true });
    }

    if (order.paymentStatus === "paid") {
      return NextResponse.json({ received: true });
    }

    if (
      order.paymentStatus !== "pending" ||
      order.orderStatus !== "pending" ||
      order.inventoryDeducted
    ) {
      return NextResponse.json({ received: true });
    }

    // Verify independently with Paystack before updating the order.
    const payment = await verifyPaystackPayment(reference);
    const expectedAmount = Math.round(order.total * 100);

    if (
      payment.status !== "success" ||
      payment.reference !== order.paymentReference ||
      payment.amount !== expectedAmount ||
      payment.currency !== order.currency
    ) {
      console.error("Paystack webhook: payment validation failed.", reference);
      return NextResponse.json({ message: "Payment validation failed." }, { status: 400 });
    }

    if (payment.paid_at && Number.isNaN(Date.parse(payment.paid_at))) {
      return NextResponse.json({ message: "Invalid payment date." }, { status: 400 });
    }

    const paidAt = payment.paid_at
      ? new Date(payment.paid_at)
      : new Date();

    const session = await mongoose.startSession();

    try {
      await session.withTransaction(async () => {
        const currentOrder = await Order.findOne({
          _id: order._id,
          paymentReference: reference,
        }).session(session);

        if (!currentOrder || currentOrder.paymentStatus === "paid") {
          return;
        }

        if (
          currentOrder.paymentStatus !== "pending" ||
          currentOrder.orderStatus !== "pending" ||
          currentOrder.inventoryDeducted
        ) {
          return;
        }

        for (const item of currentOrder.items) {
          const result = await Product.updateOne(
            {
              id: item.productId,
              status: "active",
              stock: { $gte: item.quantity },
            },
            { $inc: { stock: -item.quantity } },
            { session }
          );

          if (result.modifiedCount !== 1) {
            throw new InventoryReviewError();
          }
        }

        currentOrder.paymentStatus = "paid";
        currentOrder.inventoryDeducted = true;
        currentOrder.inventoryReviewRequired = false;
        currentOrder.paidAt = paidAt;

        await currentOrder.save({ session });
      });
    } catch (error) {
      if (!(error instanceof InventoryReviewError)) {
        throw error;
      }

      // The transaction has aborted, so no partial stock deduction remains.
      const updatedOrder = await Order.findOneAndUpdate(
        {
          _id: order._id,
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
        const latestOrder = await Order.findById(order._id);

        if (latestOrder?.paymentStatus !== "paid") {
          throw new Error("Could not record payment for inventory review.");
        }
      }
    } finally {
      await session.endSession();
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error(
      "Paystack webhook error:",
      error instanceof Error ? error.message : "Unknown error"
    );

    return NextResponse.json(
      { message: "Webhook processing failed." },
      { status: 500 }
    );
  }
}
