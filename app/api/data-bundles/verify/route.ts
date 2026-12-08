
import {
  connection,
  NextRequest,
  NextResponse,
} from "next/server";

import { connectDB } from "@/lib/db";
import { DataBundleOrder } from "@/lib/models/DataBundleOrder";
import { verifyPaystackPayment } from "@/lib/paystack";
import { rateLimit } from "@/lib/rateLimit";
import { clientIp } from "@/lib/security";

const RESPONSE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate",
  Pragma: "no-cache",
  Expires: "0",
  "Referrer-Policy": "no-referrer",
};

function jsonResponse(
  body: Record<string, unknown>,
  status = 200,
  additionalHeaders: Record<string, string> = {}
) {
  return NextResponse.json(body, {
    status,
    headers: {
      ...RESPONSE_HEADERS,
      ...additionalHeaders,
    },
  });
}

export async function GET(request: NextRequest) {
  await connection();

  try {
    // Apply rate limiting before database lookups or Paystack requests.
    const ipAddress = clientIp(request);

    const verificationLimit = rateLimit(
      `data-bundle-verify:${ipAddress}`,
      20,
      10 * 60 * 1000
    );

    if (!verificationLimit.ok) {
      return jsonResponse(
        {
          success: false,
          paymentStatus: "pending",
          message:
            "Too many verification attempts. Please wait before trying again.",
        },
        429,
        {
          "Retry-After": String(
            verificationLimit.retryAfter
          ),
        }
      );
    }

    // Read the payment reference from the callback URL.
    const reference =
      request.nextUrl.searchParams.get("reference");

    // Validate the Data Bundle payment reference.
    if (!reference || !/^SFD-[a-f0-9]{24}$/i.test(reference)) {
      return jsonResponse(
        {
          success: false,
          error: "Invalid payment reference.",
        },
        400
      );
    }

    await connectDB();

    // Retrieve only fields needed for verification and receipt display.
    const order = await DataBundleOrder.findOne({
      paymentReference: reference,
      paymentProvider: "paystack",
      currency: "GHS",
    }).select(
      [
        "paymentReference",
        "total",
        "currency",
        "paymentStatus",
        "orderStatus",
        "payerNumber",
        "beneficiaryNumber",
        "network",
        "productType",
        "sizeLabel",
        "paidAt",
        "createdAt",
      ].join(" ")
    );

    if (!order) {
      return jsonResponse(
        {
          success: false,
          paymentStatus: "unknown",
          message:
            "We could not find this payment. Please contact support if money was deducted.",
        },
        404
      );
    }

    // Only a database-confirmed paid status unlocks the receipt.
    if (order.paymentStatus === "paid") {
      return jsonResponse({
        success: true,
        paymentStatus: "paid",
        message:
          order.orderStatus === "delivered"
            ? "Your payment was confirmed successfully and your data bundle order has been delivered."
            : "Your payment was confirmed successfully. Your data bundle order is awaiting manual fulfilment.",
        receipt: {
          reference: order.paymentReference,
          paymentStatus: order.paymentStatus,
          orderStatus: order.orderStatus,
          payerNumber: order.payerNumber || "",
          beneficiaryNumber: order.beneficiaryNumber,
          network: order.network,
          productType: order.productType,
          sizeLabel: order.sizeLabel,
          total: order.total,
          currency: order.currency,
          paidAt: order.paidAt,
          createdAt: order.createdAt,
        },
      });
    }

    // Report an already failed payment without modifying the order.
    if (order.paymentStatus === "failed") {
      return jsonResponse({
        success: false,
        paymentStatus: "failed",
        message:
          "This payment was not completed successfully. Please contact support if money was deducted.",
      });
    }

    // Independently verify the transaction with Paystack.
    const payment = await verifyPaystackPayment(reference);

    // Calculate the expected payment amount in pesewas.
    const expectedAmount = Math.round(order.total * 100);

    // Validate stored amount and Paystack transaction details.
    if (
      !Number.isSafeInteger(expectedAmount) ||
      expectedAmount <= 0 ||
      payment.reference !== order.paymentReference ||
      payment.amount !== expectedAmount ||
      payment.currency !== order.currency
    ) {
      console.error(
        "Data Bundle payment validation failed:",
        String(order._id)
      );

      return jsonResponse(
        {
          success: false,
          paymentStatus: "pending",
          message:
            "We are unable to confirm this payment yet. Please try again shortly.",
        },
        400
      );
    }

    // The webhook remains responsible for recording paid status.
    if (payment.status === "success") {
      return jsonResponse({
        success: false,
        paymentStatus: "pending",
        message:
          "Paystack received your payment. We are waiting for final order confirmation. Please check again shortly.",
      });
    }

    // Do not independently mark the order as failed or paid here.
    return jsonResponse({
      success: false,
      paymentStatus: "pending",
      message:
        "Your payment has not yet been confirmed. Please check again shortly.",
    });
  } catch (error) {
    console.error(
      "Data Bundle payment verification failed:",
      error instanceof Error
        ? error.message
        : "Unknown error"
    );

    return jsonResponse(
      {
        success: false,
        paymentStatus: "pending",
        error:
          "Unable to verify your payment right now. Please try again shortly.",
      },
      500
    );
  }
}
