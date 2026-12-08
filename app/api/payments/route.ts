
import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

import { getCurrentUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rateLimit";
import { clientIp, isSameOrigin } from "@/lib/security";

import {
  FREE_DELIVERY_MIN,
  REGIONS,
} from "@/lib/delivery";

import { getDistrictsForRegion } from "@/lib/data/ghana-districts";

import { connectDB } from "@/lib/db";
import { Product } from "@/lib/models/Product";
import { Order } from "@/lib/models/Order";

import { initializePaystackPayment } from "@/lib/paystack";

const MAX_REQUEST_SIZE = 32 * 1024;
const PRODUCTION_HOSTNAME = "saminovate-farms.netlify.app";

type CartItemInput = {
  id: number;
  qty: number;
};

type OrderItemInput = {
  productId: number;
  name: string;
  unitPrice: number;
  quantity: number;
  subtotal: number;
};

function jsonResponse(
  data: Record<string, unknown>,
  status = 200
) {
  return NextResponse.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}

async function readRequestBody(
  request: NextRequest
): Promise<unknown | null> {
  const contentLength = request.headers.get("content-length");

  if (contentLength !== null) {
    if (!/^\d+$/.test(contentLength)) {
      return null;
    }

    const size = Number(contentLength);

    if (
      !Number.isSafeInteger(size) ||
      size > MAX_REQUEST_SIZE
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

      if (done) break;

      totalSize += value.byteLength;

      if (totalSize > MAX_REQUEST_SIZE) {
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
    return JSON.parse(
      new TextDecoder("utf-8", { fatal: true }).decode(body)
    );
  } catch {
    return null;
  }
}

function toPesewas(
  value: unknown,
  allowZero = false
): number | null {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < 0 ||
    (!allowZero && value === 0)
  ) {
    return null;
  }

  const amount = Math.round(value * 100);

  if (
    !Number.isSafeInteger(amount) ||
    (!allowZero && amount <= 0) ||
    Math.abs(value * 100 - amount) > 0.000001
  ) {
    return null;
  }

  return amount;
}

function getApplicationUrl(): string | null {
  const configuredUrl = process.env.APP_URL;

  if (!configuredUrl) return null;

  try {
    const url = new URL(configuredUrl);

    const isProduction = process.env.NODE_ENV === "production";

    if (
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      !["http:", "https:"].includes(url.protocol) ||
      (isProduction && url.protocol !== "https:") ||
      (url.pathname !== "/" && url.pathname !== "")
    ) {
      return null;
    }

    // Restrict production payment callbacks to the official domain.
    if (
      isProduction &&
      url.hostname !== PRODUCTION_HOSTNAME
    ) {
      return null;
    }

    if (
      !isProduction &&
      url.protocol === "http:" &&
      !["localhost", "127.0.0.1"].includes(url.hostname)
    ) {
      return null;
    }

    return url.origin;
  } catch {
    return null;
  }
}

// CREATE ORDER AND INITIALIZE PAYSTACK PAYMENT
export async function POST(request: NextRequest) {
  try {
    if (!isSameOrigin(request)) {
      return jsonResponse(
        { error: "Request blocked." },
        403
      );
    }

    const user = await getCurrentUser();

    if (!user) {
      return jsonResponse(
        { error: "Please log in before placing an order." },
        401
      );
    }

    const limit = rateLimit(
      `payment-init:${user.id}:${clientIp(request)}`,
      5,
      10 * 60 * 1000
    );

    if (!limit.ok) {
      return NextResponse.json(
        {
          error: "Too many payment attempts. Please try again later.",
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(limit.retryAfter),
            "Cache-Control": "no-store",
          },
        }
      );
    }

    if (
      typeof user.email !== "string" ||
      !user.email.trim()
    ) {
      return jsonResponse(
        { error: "Your account must have an email address." },
        400
      );
    }

    const email = user.email.trim();

    const appUrl = getApplicationUrl();

    if (!appUrl) {
      console.error("APP_URL is missing or invalid.");

      return jsonResponse(
        { error: "Payment service is not configured." },
        500
      );
    }

    const payload = await readRequestBody(request);

    if (
      !payload ||
      typeof payload !== "object" ||
      Array.isArray(payload)
    ) {
      return jsonResponse(
        { error: "Invalid or oversized request body." },
        400
      );
    }

    const body = payload as Record<string, unknown>;

    const {
      items,
      region,
      district,
      phone,
      address,
    } = body;

    if (
      !Array.isArray(items) ||
      items.length === 0 ||
      items.length > 50
    ) {
      return jsonResponse(
        { error: "Your cart is empty or contains too many items." },
        400
      );
    }

    if (typeof region !== "string") {
      return jsonResponse(
        { error: "Please select a delivery region." },
        400
      );
    }

    const selectedRegion = REGIONS.find(
      (item) => item.name === region
    );

    if (!selectedRegion) {
      return jsonResponse(
        { error: "Invalid delivery region." },
        400
      );
    }

    if (
      typeof district !== "string" ||
      !district.trim()
    ) {
      return jsonResponse(
        { error: "Please select a delivery district." },
        400
      );
    }

    const selectedDistrict = district.trim();

    const validDistricts = getDistrictsForRegion(
      selectedRegion.name
    );

    if (!validDistricts.includes(selectedDistrict)) {
      return jsonResponse(
        { error: "Invalid delivery district for the selected region." },
        400
      );
    }

    if (
      typeof phone !== "string" ||
      phone.trim().length < 7 ||
      phone.trim().length > 20 ||
      /[\u0000-\u001f\u007f]/.test(phone)
    ) {
      return jsonResponse(
        { error: "Please provide a valid phone number." },
        400
      );
    }

    if (
      typeof address !== "string" ||
      address.trim().length < 5 ||
      address.trim().length > 300 ||
      /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(address)
    ) {
      return jsonResponse(
        { error: "Please provide a valid delivery address." },
        400
      );
    }

    const cartItems: CartItemInput[] = [];
    const seenIds = new Set<number>();

    for (const item of items) {
      if (
        !item ||
        typeof item !== "object" ||
        Array.isArray(item)
      ) {
        return jsonResponse(
          { error: "Invalid cart item." },
          400
        );
      }

      const cartItem = item as Record<string, unknown>;

      const id = cartItem.id;
      const qty = cartItem.qty;

      if (
        typeof id !== "number" ||
        !Number.isSafeInteger(id) ||
        id < 1 ||
        typeof qty !== "number" ||
        !Number.isSafeInteger(qty) ||
        qty < 1 ||
        qty > 10
      ) {
        return jsonResponse(
          { error: "Invalid product quantity." },
          400
        );
      }

      if (seenIds.has(id)) {
        return jsonResponse(
          { error: "Duplicate products are not allowed in the cart." },
          400
        );
      }

      seenIds.add(id);
      cartItems.push({ id, qty });
    }

    await connectDB();

    const productIds = cartItems.map((item) => item.id);

    const databaseProducts = await Product.find({
      id: { $in: productIds },
      status: "active",
    })
      .select(
        "id name price oldPrice stock status deliveryRegions deliveryDistricts"
      )
      .lean();

    const productsById = new Map(
      databaseProducts.map((product) => [product.id, product])
    );

    const orderItems: OrderItemInput[] = [];

    let itemsTotalPesewas = 0;

    for (const cartItem of cartItems) {
      const product = productsById.get(cartItem.id);

      if (!product) {
        return jsonResponse(
          {
            error:
              "One of the products is unavailable or no longer active.",
          },
          400
        );
      }

      if (
        typeof product.name !== "string" ||
        !product.name.trim()
      ) {
        return jsonResponse(
          { error: "A product has invalid information." },
          400
        );
      }

      const allowedRegions = product.deliveryRegions;

      if (
        Array.isArray(allowedRegions) &&
        allowedRegions.length > 0 &&
        !(allowedRegions as string[]).includes(selectedRegion.name)
      ) {
        return jsonResponse(
          {
            error: `${product.name} cannot currently be delivered to ${selectedRegion.name}. Please remove this product or select another delivery region.`,
            productId: product.id,
            unavailableRegion: selectedRegion.name,
          },
          400
        );
      }

      const districtCoverage = product.deliveryDistricts;

      if (
        Array.isArray(districtCoverage) &&
        districtCoverage.length > 0
      ) {
        const regionCoverage = districtCoverage.find(
          (coverage) => coverage.region === selectedRegion.name
        );

        if (
          !regionCoverage ||
          !Array.isArray(regionCoverage.districts) ||
          !regionCoverage.districts.includes(selectedDistrict)
        ) {
          return jsonResponse(
            {
              error: `${product.name} cannot currently be delivered to ${selectedDistrict}, ${selectedRegion.name}. Please remove this product or select another delivery location.`,
              productId: product.id,
              unavailableRegion: selectedRegion.name,
              unavailableDistrict: selectedDistrict,
            },
            400
          );
        }
      }

      const unitPricePesewas = toPesewas(product.price);

      if (unitPricePesewas === null) {
        console.error(
          `Invalid price for product ID ${product.id}.`
        );

        return jsonResponse(
          { error: "A product has an invalid price." },
          400
        );
      }

      const availableStock =
        typeof product.stock === "number" &&
        Number.isFinite(product.stock)
          ? Math.max(0, Math.floor(product.stock))
          : 0;

      if (availableStock < cartItem.qty) {
        return jsonResponse(
          {
            error: `Only ${availableStock} unit(s) of ${product.name} are available.`,
          },
          400
        );
      }

      const subtotalPesewas =
        unitPricePesewas * cartItem.qty;

      if (!Number.isSafeInteger(subtotalPesewas)) {
        return jsonResponse(
          { error: "Invalid product subtotal." },
          400
        );
      }

      itemsTotalPesewas += subtotalPesewas;

      if (!Number.isSafeInteger(itemsTotalPesewas)) {
        return jsonResponse(
          { error: "Order total is too large." },
          400
        );
      }

      orderItems.push({
        productId: product.id,
        name: product.name.trim(),
        unitPrice: unitPricePesewas / 100,
        quantity: cartItem.qty,
        subtotal: subtotalPesewas / 100,
      });
    }

    const freeDeliveryThreshold = toPesewas(
      FREE_DELIVERY_MIN,
      true
    );

    const regionalDeliveryFee = toPesewas(
      selectedRegion.fee,
      true
    );

    if (
      freeDeliveryThreshold === null ||
      regionalDeliveryFee === null
    ) {
      console.error("Invalid delivery pricing configuration.");

      return jsonResponse(
        { error: "Delivery pricing is not configured correctly." },
        500
      );
    }

    const deliveryFeePesewas =
      itemsTotalPesewas >= freeDeliveryThreshold
        ? 0
        : regionalDeliveryFee;

    const totalPesewas =
      itemsTotalPesewas + deliveryFeePesewas;

    if (
      !Number.isSafeInteger(totalPesewas) ||
      totalPesewas <= 0
    ) {
      return jsonResponse(
        { error: "Invalid order total." },
        400
      );
    }

    const itemsTotal = itemsTotalPesewas / 100;
    const deliveryFee = deliveryFeePesewas / 100;
    const total = totalPesewas / 100;

    const reference = `SF-${randomBytes(12).toString("hex")}`;

    // Save the order before initializing payment.
    // Do not delete it if the payment request times out:
    // the outcome may be uncertain and needs reconciliation.
    const order = await Order.create({
      userId: user.id,
      customerName: user.name?.trim() || "Customer",
      customerEmail: email,
      customerPhone: phone.trim(),
      deliveryAddress: address.trim(),
      deliveryRegion: selectedRegion.name,
      deliveryDistrict: selectedDistrict,
      items: orderItems,
      itemsTotal,
      deliveryFee,
      total,
      currency: "GHS",
      paymentProvider: "paystack",
      paymentReference: reference,
      paymentStatus: "pending",
      inventoryDeducted: false,
      inventoryReviewRequired: false,
      orderStatus: "pending",
    });

    const payment = await initializePaystackPayment({
      email,
      amount: totalPesewas,
      reference,
      callbackUrl: `${appUrl}/checkout/verify`,
    });

    if (payment.reference !== reference) {
      console.error(
        "Paystack returned a mismatched payment reference."
      );

      return jsonResponse(
        { error: "Unable to confirm payment initialization." },
        502
      );
    }

    order.authorizationUrl = payment.authorization_url;
    await order.save();

    return jsonResponse({
      authorizationUrl: payment.authorization_url,
      reference,
    });
  } catch (error) {
    console.error(
      "Order creation or payment initialization failed:",
      error instanceof Error
        ? error.message
        : "Unknown error"
    );

    return jsonResponse(
      { error: "Unable to start payment. Please try again." },
      500
    );
  }
}
