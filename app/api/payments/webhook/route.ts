
import { createHmac, timingSafeEqual } from "node:crypto";
import mongoose from "mongoose";

import { NextRequest, NextResponse } from "next/server";

import { connectDB } from "@/lib/db";
import { Order } from "@/lib/models/Order";
import { Product } from "@/lib/models/Product";
import { DataBundleOrder } from "@/lib/models/DataBundleOrder";
import { DataPlan } from "@/lib/models/DataPlan";
import { verifyPaystackPayment } from "@/lib/paystack";

const MAX_WEBHOOK_BODY_SIZE = 64 * 1024;

class InventoryReviewError extends Error {
  constructor() {
    super("Inventory review required.");
    this.name = "InventoryReviewError";
  }
}

function webhookResponse(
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

// Read the request body without allowing unlimited memory consumption.
async function readWebhookBody(
  request: NextRequest
): Promise<string | null> {
  const contentLength = request.headers.get("content-length");

  if (contentLength !== null) {
    if (!/^\d+$/.test(contentLength)) {
      return null;
    }

    const declaredSize = Number(contentLength);

    if (
      !Number.isSafeInteger(declaredSize) ||
      declaredSize > MAX_WEBHOOK_BODY_SIZE
    ) {
      return null;
    }
  }

  if (!request.body) {
    return null;
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalSize = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();

      if (done) {
        break;
      }

      totalSize += value.byteLength;

      if (totalSize > MAX_WEBHOOK_BODY_SIZE) {
        await reader.cancel();
        return null;
      }

      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const body = new Uint8Array(totalSize);
  let offset = 0;

  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }

  try {
    return new TextDecoder("utf-8", {
      fatal: true,
    }).decode(body);
  } catch {
    return null;
  }
}

// Convert a stored Ghana cedi amount into safe Paystack pesewas.
function getExpectedAmount(total: number): number | null {
  if (
    typeof total !== "number" ||
    !Number.isFinite(total) ||
    total <= 0
  ) {
    return null;
  }

  const amount = Math.round(total * 100);

  if (!Number.isSafeInteger(amount) || amount <= 0) {
    return null;
  }

  return amount;
}

// Require Paystack's actual payment timestamp.
function getPaidAt(value?: string): Date | null {
  if (
    typeof value !== "string" ||
    !value.trim()
  ) {
    return null;
  }

  const timestamp = Date.parse(value);

  if (!Number.isFinite(timestamp)) {
    return null;
  }

  return new Date(timestamp);
}

export async function POST(request: NextRequest) {
  try {
    const secretKey = process.env.PAYSTACK_SECRET_KEY;
    const signature = request.headers.get("x-paystack-signature");

    if (
      !secretKey ||
      !secretKey.startsWith("sk_") ||
      !signature ||
      !/^[a-f0-9]{128}$/i.test(signature)
    ) {
      return webhookResponse(
        { message: "Unauthorized." },
        401
      );
    }

    // Enforce the request-size limit before reading the body.
    const rawBody = await readWebhookBody(request);

    if (rawBody === null) {
      return webhookResponse(
        { message: "Invalid or oversized webhook body." },
        413
      );
    }

    // Verify the original raw body using Paystack's HMAC signature.
    const expectedSignature = createHmac("sha512", secretKey)
      .update(rawBody)
      .digest();

    const suppliedSignature = Buffer.from(signature, "hex");

    if (
      suppliedSignature.length !== expectedSignature.length ||
      !timingSafeEqual(
        suppliedSignature,
        expectedSignature
      )
    ) {
      return webhookResponse(
        { message: "Invalid signature." },
        401
      );
    }

    // Parse JSON only after signature verification.
    let parsedEvent: unknown;

    try {
      parsedEvent = JSON.parse(rawBody);
    } catch {
      return webhookResponse(
        { message: "Invalid webhook JSON." },
        400
      );
    }

    if (!isRecord(parsedEvent)) {
      return webhookResponse(
        { message: "Invalid webhook event." },
        400
      );
    }

    // Ignore events that do not represent successful charges.
    if (parsedEvent.event !== "charge.success") {
      return webhookResponse({ received: true });
    }

    if (!isRecord(parsedEvent.data)) {
      return webhookResponse(
        { message: "Invalid payment data." },
        400
      );
    }

    const reference = parsedEvent.data.reference;

    const isStoreOrder =
      typeof reference === "string" &&
      /^SF-[a-f0-9]{24}$/.test(reference);

    const isDataBundleOrder =
      typeof reference === "string" &&
      /^SFD-[a-f0-9]{24}$/.test(reference);

    if (!isStoreOrder && !isDataBundleOrder) {
      return webhookResponse(
        { message: "Invalid reference." },
        400
      );
    }

    await connectDB();

    // ============================================================
    // DATA BUNDLE PAYMENT PROCESSING
    // ============================================================

    if (isDataBundleOrder) {
      const order = await DataBundleOrder.findOne({
        paymentReference: reference,
        paymentProvider: "paystack",
        currency: "GHS",
      });

      if (!order) {
        console.error(
          "Paystack webhook: Data Bundle order not found. Retrying is permitted."
        );

        // Allow Paystack to retry in case the order is temporarily unavailable.
        return webhookResponse(
          { message: "Data Bundle order not found." },
          500
        );
      }

      if (order.paymentStatus === "paid") {
        return webhookResponse({ received: true });
      }

      if (
        order.paymentStatus !== "pending" ||
        order.orderStatus !== "pending"
      ) {
        return webhookResponse({ received: true });
      }

      // Verify the transaction independently with Paystack.
      const payment = await verifyPaystackPayment(reference);

      const expectedAmount = getExpectedAmount(order.total);

      if (
        expectedAmount === null ||
        payment.status !== "success" ||
        payment.reference !== order.paymentReference ||
        payment.amount !== expectedAmount ||
        payment.currency !== order.currency
      ) {
        console.error(
          "Paystack webhook: Data Bundle payment validation failed."
        );

        return webhookResponse(
          { message: "Payment validation failed." },
          400
        );
      }

      const paidAt = getPaidAt(payment.paid_at);

      if (!paidAt) {
        console.error(
          "Paystack webhook: Data Bundle payment timestamp is missing or invalid."
        );

        return webhookResponse(
          { message: "Payment timestamp unavailable." },
          500
        );
      }

      const session = await mongoose.startSession();

      let paymentRecorded = false;

      try {
        await session.withTransaction(async () => {
          const currentOrder = await DataBundleOrder.findOne({
            _id: order._id,
            paymentReference: reference,
          }).session(session);

          if (!currentOrder) {
            return;
          }

          // Another request may already have confirmed payment.
          if (currentOrder.paymentStatus === "paid") {
            paymentRecorded = true;
            return;
          }

          if (
            currentOrder.paymentStatus !== "pending" ||
            currentOrder.orderStatus !== "pending"
          ) {
            return;
          }

          let inventoryReviewRequired = false;

          if (!currentOrder.planId) {
            inventoryReviewRequired = true;
          } else {
            const plan = await DataPlan.findById(
              currentOrder.planId
            )
              .select("stock")
              .session(session);

            if (!plan) {
              inventoryReviewRequired = true;
            } else if (
              plan.stock !== null &&
              plan.stock !== undefined
            ) {
              const stockResult = await DataPlan.updateOne(
                {
                  _id: currentOrder.planId,
                  stock: { $gte: 1 },
                },
                {
                  $inc: { stock: -1 },
                },
                { session }
              );

              if (stockResult.modifiedCount !== 1) {
                inventoryReviewRequired = true;
              }
            }
          }

          // Payment is confirmed even if stock requires review.
          currentOrder.paymentStatus = "paid";
          currentOrder.inventoryReviewRequired =
            inventoryReviewRequired;
          currentOrder.paidAt = paidAt;

          await currentOrder.save({ session });

          paymentRecorded = true;
        });
      } finally {
        await session.endSession();
      }

      if (!paymentRecorded) {
        throw new Error(
          "Data Bundle payment was not recorded."
        );
      }

      // Data Bundle delivery remains a separate manual admin action.
      return webhookResponse({ received: true });
    }

    // ============================================================
    // NORMAL STORE PRODUCT PAYMENT PROCESSING
    // ============================================================

    const order = await Order.findOne({
      paymentReference: reference,
      paymentProvider: "paystack",
      currency: "GHS",
    });

    if (!order) {
      console.error(
        "Paystack webhook: Store order not found. Retrying is permitted."
      );

      return webhookResponse(
        { message: "Store order not found." },
        500
      );
    }

    if (order.paymentStatus === "paid") {
      return webhookResponse({ received: true });
    }

    if (
      order.paymentStatus !== "pending" ||
      order.orderStatus !== "pending" ||
      order.inventoryDeducted
    ) {
      return webhookResponse({ received: true });
    }

    const payment = await verifyPaystackPayment(reference);

    const expectedAmount = getExpectedAmount(order.total);

    if (
      expectedAmount === null ||
      payment.status !== "success" ||
      payment.reference !== order.paymentReference ||
      payment.amount !== expectedAmount ||
      payment.currency !== order.currency
    ) {
      console.error(
        "Paystack webhook: Store payment validation failed."
      );

      return webhookResponse(
        { message: "Payment validation failed." },
        400
      );
    }

    const paidAt = getPaidAt(payment.paid_at);

    if (!paidAt) {
      console.error(
        "Paystack webhook: Store payment timestamp is missing or invalid."
      );

      return webhookResponse(
        { message: "Payment timestamp unavailable." },
        500
      );
    }

    const session = await mongoose.startSession();

    let paymentRecorded = false;

    try {
      try {
        await session.withTransaction(async () => {
          const currentOrder = await Order.findOne({
            _id: order._id,
            paymentReference: reference,
          }).session(session);

          if (!currentOrder) {
            return;
          }

          if (currentOrder.paymentStatus === "paid") {
            paymentRecorded = true;
            return;
          }

          if (
            currentOrder.paymentStatus !== "pending" ||
            currentOrder.orderStatus !== "pending" ||
            currentOrder.inventoryDeducted
          ) {
            return;
          }

          // Deduct all product stock within the same transaction.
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
              throw new InventoryReviewError();
            }
          }

          currentOrder.paymentStatus = "paid";
          currentOrder.inventoryDeducted = true;
          currentOrder.inventoryReviewRequired = false;
          currentOrder.paidAt = paidAt;

          await currentOrder.save({ session });

          paymentRecorded = true;
        });
      } catch (error) {
        if (!(error instanceof InventoryReviewError)) {
          throw error;
        }

        // The inventory transaction was aborted.
        // Record the confirmed payment for administrator review.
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
          {
            new: true,
            runValidators: true,
          }
        );

        if (updatedOrder) {
          paymentRecorded = true;
        } else {
          // Another webhook may have completed the payment.
          const latestOrder = await Order.findById(order._id);

          if (latestOrder?.paymentStatus === "paid") {
            paymentRecorded = true;
          }
        }
      }
    } finally {
      await session.endSession();
    }

    if (!paymentRecorded) {
      throw new Error(
        "Store payment was not recorded."
      );
    }

    return webhookResponse({ received: true });
  } catch (error) {
    console.error(
      "Paystack webhook processing error:",
      error instanceof Error
        ? error.message
        : "Unknown error"
    );

    return webhookResponse(
      { message: "Webhook processing failed." },
      500
    );
  }
}
