
import { randomBytes } from "node:crypto";

import { NextRequest, NextResponse } from "next/server";

import { rateLimit } from "@/lib/rateLimit";
import { clientIp, isSameOrigin } from "@/lib/security";

import { connectDB } from "@/lib/db";
import { DataPlan } from "@/lib/models/DataPlan";
import { NetworkSetting } from "@/lib/models/NetworkSetting";
import { DataBundleOrder } from "@/lib/models/DataBundleOrder";

import { initializePaystackPayment } from "@/lib/paystack";

type ProductType = "standard" | "ishare" | "bigtime";

type PaymentRequest = {
  planId?: unknown;
  payerNumber?: unknown;
  beneficiaryNumber?: unknown;
};

const MAX_BODY_SIZE = 8 * 1024;
const PRODUCTION_HOSTNAME = "saminovate-farms.netlify.app";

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

async function readRequestJson(
  request: NextRequest
): Promise<{ ok: boolean; value?: unknown }> {
  const contentLength = request.headers.get("content-length");

  if (contentLength !== null) {
    const parsedLength = Number(contentLength);

    if (
      !Number.isSafeInteger(parsedLength) ||
      parsedLength < 0 ||
      parsedLength > MAX_BODY_SIZE
    ) {
      return { ok: false };
    }
  }

  if (!request.body) {
    return { ok: false };
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalSize = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();

      if (done) break;

      totalSize += value.byteLength;

      if (totalSize > MAX_BODY_SIZE) {
        await reader.cancel();
        return { ok: false };
      }

      chunks.push(value);
    }

    const combined = new Uint8Array(totalSize);
    let offset = 0;

    for (const chunk of chunks) {
      combined.set(chunk, offset);
      offset += chunk.byteLength;
    }

    const decoded = new TextDecoder("utf-8", {
      fatal: true,
    }).decode(combined);

    return {
      ok: true,
      value: JSON.parse(decoded),
    };
  } catch {
    return { ok: false };
  } finally {
    reader.releaseLock();
  }
}

function isCompatibleProductType(
  network: string,
  productType: string
): boolean {
  if (network === "mtn" || network === "telecel") {
    return productType === "standard";
  }

  if (network === "airteltigo") {
    return (
      productType === "ishare" ||
      productType === "bigtime"
    );
  }

  return false;
}

function getApplicationUrl(): URL | null {
  const configuredUrl = process.env.APP_URL?.trim();

  if (!configuredUrl) {
    return null;
  }

  try {
    const url = new URL(configuredUrl);

    if (
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      (url.pathname !== "/" && url.pathname !== "")
    ) {
      return null;
    }

    if (process.env.NODE_ENV === "production") {
      if (
        url.protocol !== "https:" ||
        url.hostname !== PRODUCTION_HOSTNAME
      ) {
        return null;
      }
    } else {
      const isLocalhost =
        url.hostname === "localhost" ||
        url.hostname === "127.0.0.1";

      if (
        url.protocol !== "https:" &&
        !(url.protocol === "http:" && isLocalhost)
      ) {
        return null;
      }
    }

    return url;
  } catch {
    return null;
  }
}

// Guest Data Bundle payment initialization.
export async function POST(request: NextRequest) {
  try {
    if (!isSameOrigin(request)) {
      return jsonResponse(
        { error: "Request blocked." },
        403
      );
    }

    const contentType =
      request.headers.get("content-type") || "";

    if (
      !contentType.toLowerCase().startsWith("application/json")
    ) {
      return jsonResponse(
        { error: "A JSON request body is required." },
        415
      );
    }

    const ipAddress = clientIp(request);

    const limit = rateLimit(
      `data-bundle-payment:guest:${ipAddress}`,
      5,
      10 * 60 * 1000
    );

    if (!limit.ok) {
      return jsonResponse(
        {
          error:
            "Too many payment attempts. Please try again later.",
        },
        429,
        {
          "Retry-After": String(limit.retryAfter),
        }
      );
    }

    const applicationUrl = getApplicationUrl();

    if (!applicationUrl) {
      console.error(
        "APP_URL is missing or invalid for Data Bundle checkout."
      );

      return jsonResponse(
        { error: "Payment service is not configured." },
        500
      );
    }

    const parsedBody = await readRequestJson(request);

    if (
      !parsedBody.ok ||
      !parsedBody.value ||
      typeof parsedBody.value !== "object" ||
      Array.isArray(parsedBody.value)
    ) {
      return jsonResponse(
        { error: "Invalid request body." },
        400
      );
    }

    const payload =
      parsedBody.value as Record<string, unknown>;

    // Accept only the fields required for guest checkout.
    const allowedFields = new Set([
      "planId",
      "payerNumber",
      "beneficiaryNumber",
    ]);

    if (
      Object.keys(payload).some(
        (key) => !allowedFields.has(key)
      )
    ) {
      return jsonResponse(
        { error: "Unexpected request fields." },
        400
      );
    }

    const {
      planId,
      payerNumber,
      beneficiaryNumber,
    } = payload as PaymentRequest;

    if (
      typeof planId !== "string" ||
      !/^[a-f\d]{24}$/i.test(planId)
    ) {
      return jsonResponse(
        { error: "Please select a valid data bundle." },
        400
      );
    }

    const normalizedPayer =
      typeof payerNumber === "string"
        ? payerNumber.trim()
        : "";

    if (!/^\+?[0-9]{7,15}$/.test(normalizedPayer)) {
      return jsonResponse(
        {
          error:
            "Please provide a valid payer mobile-money number.",
        },
        400
      );
    }

    const normalizedBeneficiary =
      typeof beneficiaryNumber === "string"
        ? beneficiaryNumber.trim()
        : "";

    if (
      !/^\+?[0-9]{7,15}$/.test(normalizedBeneficiary)
    ) {
      return jsonResponse(
        {
          error: "Please provide a valid recipient phone number.",
        },
        400
      );
    }

    await connectDB();

    // Retrieve trusted plan information from the database.
    // Never accept the price or bundle size from the customer.
    const plan = await DataPlan.findById(planId)
      .select(
        "network productType sizeLabel sizeMB price available stock enabled"
      )
      .lean();

    if (!plan) {
      return jsonResponse(
        { error: "This data bundle could not be found." },
        404
      );
    }

    if (plan.enabled !== true) {
      return jsonResponse(
        {
          error:
            "This data bundle is currently unavailable.",
        },
        400
      );
    }

    if (plan.available !== true) {
      return jsonResponse(
        {
          error:
            "This data bundle is currently out of stock.",
        },
        400
      );
    }

    if (
      !isCompatibleProductType(
        plan.network,
        plan.productType
      )
    ) {
      return jsonResponse(
        {
          error:
            "This data bundle has an invalid network category.",
        },
        400
      );
    }

    const networkSetting = await NetworkSetting.findById(
      plan.network
    )
      .select("enabled")
      .lean();

    if (!networkSetting || networkSetting.enabled !== true) {
      return jsonResponse(
        {
          error:
            "This mobile network is currently unavailable.",
        },
        400
      );
    }

    // Null or undefined stock means stock is not numerically tracked.
    // Tracked stock must be a valid positive integer.
    if (
      plan.stock !== null &&
      plan.stock !== undefined &&
      (
        !Number.isSafeInteger(plan.stock) ||
        plan.stock < 1
      )
    ) {
      return jsonResponse(
        {
          error:
            "This data bundle is currently out of stock.",
        },
        400
      );
    }

    if (
      !Number.isFinite(plan.price) ||
      plan.price <= 0 ||
      !Number.isSafeInteger(
        Math.round(plan.price * 100)
      )
    ) {
      console.error(
        "Invalid Data Bundle price for plan:",
        planId
      );

      return jsonResponse(
        {
          error: "This data bundle has an invalid price.",
        },
        400
      );
    }

    if (
      !Number.isSafeInteger(plan.sizeMB) ||
      plan.sizeMB < 1 ||
      typeof plan.sizeLabel !== "string" ||
      !plan.sizeLabel.trim()
    ) {
      console.error(
        "Invalid Data Bundle size for plan:",
        planId
      );

      return jsonResponse(
        {
          error:
            "This data bundle has invalid size information.",
        },
        400
      );
    }

    const unitPrice = Number(plan.price.toFixed(2));
    const amountInPesewas = Math.round(unitPrice * 100);

    if (
      !Number.isSafeInteger(amountInPesewas) ||
      amountInPesewas <= 0
    ) {
      return jsonResponse(
        {
          error: "Invalid payment amount.",
        },
        400
      );
    }

    const reference =
      `SFD-${randomBytes(12).toString("hex")}`;

    // Technical Paystack email only.
    // It is not the customer's actual email address.
    const paymentEmail =
      `data-bundle-${reference.toLowerCase()}@${applicationUrl.hostname}`;

    // Create the pending order before calling Paystack.
    // This allows a later webhook to locate the order even if
    // the initialization response is interrupted.
    const order = await DataBundleOrder.create({
      customerEmail: paymentEmail,
      payerNumber: normalizedPayer,
      planId: plan._id,
      network: plan.network,
      productType: plan.productType as ProductType,
      sizeLabel: plan.sizeLabel,
      sizeMB: plan.sizeMB,
      unitPrice,
      total: unitPrice,
      beneficiaryNumber: normalizedBeneficiary,
      currency: "GHS",
      paymentProvider: "paystack",
      paymentReference: reference,
      paymentStatus: "pending",
      orderStatus: "pending",
    });

    let payment;

    try {
      payment = await initializePaystackPayment({
        email: paymentEmail,
        amount: amountInPesewas,
        reference,
        callbackUrl:
          `${applicationUrl.origin}/data-bundles/verify`,
      });
    } catch (error) {
      // Keep the pending order. The request may have reached
      // Paystack even if our application did not receive the response.
      console.error(
        "Data Bundle Paystack initialization outcome is uncertain:",
        error instanceof Error
          ? error.message
          : "Unknown error"
      );

      throw error;
    }

    if (payment.reference !== reference) {
      // Do not delete the order. Investigate the mismatch and
      // reconcile it against Paystack if necessary.
      console.error(
        "Paystack returned a mismatched Data Bundle reference.",
        {
          orderId: order._id.toString(),
          expectedReference: reference,
          returnedReference: payment.reference,
        }
      );

      return jsonResponse(
        {
          error:
            "Unable to confirm payment initialization.",
        },
        502
      );
    }

    // Save only the authorization URL.
    // Payment status remains controlled by verified payment handling.
    order.authorizationUrl = payment.authorization_url;
    await order.save();

    return jsonResponse({
      authorizationUrl: payment.authorization_url,
      reference,
    });
  } catch (error) {
    console.error(
      "Data Bundle payment initialization failed:",
      error instanceof Error
        ? error.message
        : "Unknown error"
    );

    return jsonResponse(
      {
        error:
          "Unable to start payment. Please try again.",
      },
      500
    );
  }
}
