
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

// CREATE ORDER AND INITIALIZE PAYSTACK PAYMENT
export async function POST(request: NextRequest) {
  try {
    if (!isSameOrigin(request)) {
      return NextResponse.json(
        { error: "Request blocked." },
        { status: 403 }
      );
    }

    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json(
        { error: "Please log in before placing an order." },
        { status: 401 }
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
          error:
            "Too many payment attempts. Please try again later.",
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(limit.retryAfter),
          },
        }
      );
    }

    if (!user.email) {
      return NextResponse.json(
        { error: "Your account must have an email address." },
        { status: 400 }
      );
    }

    const appUrl = process.env.APP_URL?.replace(/\/+$/, "");

    if (!appUrl) {
      console.error("APP_URL is not configured.");

      return NextResponse.json(
        { error: "Payment service is not configured." },
        { status: 500 }
      );
    }

    let payload: {
      items?: unknown;
      region?: unknown;
      district?: unknown;
      phone?: unknown;
      address?: unknown;
    };

    try {
      const parsed: unknown = await request.json();

      if (
        !parsed ||
        typeof parsed !== "object" ||
        Array.isArray(parsed)
      ) {
        return NextResponse.json(
          { error: "Invalid request body." },
          { status: 400 }
        );
      }

      payload = parsed as typeof payload;
    } catch {
      return NextResponse.json(
        { error: "Invalid request body." },
        { status: 400 }
      );
    }

    const { items, region, district, phone, address } = payload;

    if (
      !Array.isArray(items) ||
      items.length === 0 ||
      items.length > 50
    ) {
      return NextResponse.json(
        {
          error:
            "Your cart is empty or contains too many items.",
        },
        { status: 400 }
      );
    }

    if (typeof region !== "string") {
      return NextResponse.json(
        { error: "Please select a delivery region." },
        { status: 400 }
      );
    }

    const selectedRegion = REGIONS.find(
      (item) => item.name === region
    );

    if (!selectedRegion) {
      return NextResponse.json(
        { error: "Invalid delivery region." },
        { status: 400 }
      );
    }

    // Validate the selected district against the server's
    // Ghana district list, not just the customer's browser.
    if (
      typeof district !== "string" ||
      !district.trim()
    ) {
      return NextResponse.json(
        { error: "Please select a delivery district." },
        { status: 400 }
      );
    }

    const selectedDistrict = district.trim();
    const validDistricts = getDistrictsForRegion(
      selectedRegion.name
    );

    if (!validDistricts.includes(selectedDistrict)) {
      return NextResponse.json(
        { error: "Invalid delivery district for the selected region." },
        { status: 400 }
      );
    }

    if (
      typeof phone !== "string" ||
      phone.trim().length < 7 ||
      phone.trim().length > 20
    ) {
      return NextResponse.json(
        { error: "Please provide a valid phone number." },
        { status: 400 }
      );
    }

    if (
      typeof address !== "string" ||
      address.trim().length < 5 ||
      address.trim().length > 300
    ) {
      return NextResponse.json(
        { error: "Please provide a valid delivery address." },
        { status: 400 }
      );
    }

    const cartItems: CartItemInput[] = [];
    const seenIds = new Set<number>();

    for (const item of items) {
      if (
        !item ||
        typeof item !== "object" ||
        !("id" in item) ||
        !("qty" in item)
      ) {
        return NextResponse.json(
          { error: "Invalid cart item." },
          { status: 400 }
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
        return NextResponse.json(
          { error: "Invalid product quantity." },
          { status: 400 }
        );
      }

      if (seenIds.has(id)) {
        return NextResponse.json(
          {
            error:
              "Duplicate products are not allowed in the cart.",
          },
          { status: 400 }
        );
      }

      seenIds.add(id);
      cartItems.push({ id, qty });
    }

    // Connect to MongoDB and retrieve trusted product records.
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

    for (const cartItem of cartItems) {
      const product = productsById.get(cartItem.id);

      if (!product) {
        return NextResponse.json(
          {
            error:
              "One of the products is unavailable or no longer active.",
          },
          { status: 400 }
        );
      }

      // Check region coverage.
      // Missing or empty deliveryRegions means nationwide
      // availability for legacy products.
      const allowedRegions = product.deliveryRegions;

      if (
        Array.isArray(allowedRegions) &&
        allowedRegions.length > 0 &&
        !(allowedRegions as string[]).includes(selectedRegion.name)
      ) {
        return NextResponse.json(
          {
            error: `${product.name} cannot currently be delivered to ${selectedRegion.name}. Please remove this product or select another delivery region.`,
            productId: product.id,
            unavailableRegion: selectedRegion.name,
          },
          { status: 400 }
        );
      }

      // Check district coverage.
      // Missing or empty deliveryDistricts means the product
      // can be delivered anywhere within its allowed region(s).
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
          return NextResponse.json(
            {
              error: `${product.name} cannot currently be delivered to ${selectedDistrict}, ${selectedRegion.name}. Please remove this product or select another delivery location.`,
              productId: product.id,
              unavailableRegion: selectedRegion.name,
              unavailableDistrict: selectedDistrict,
            },
            { status: 400 }
          );
        }
      }

      if (
        !Number.isFinite(product.price) ||
        product.price <= 0
      ) {
        console.error(
          `Invalid price for product ID ${product.id}.`
        );

        return NextResponse.json(
          { error: "A product has an invalid price." },
          { status: 400 }
        );
      }

      const availableStock = Math.max(
        0,
        Math.floor(product.stock ?? 0)
      );

      if (availableStock < cartItem.qty) {
        return NextResponse.json(
          {
            error: `Only ${availableStock} unit(s) of ${product.name} are available.`,
          },
          { status: 400 }
        );
      }

      // The database price is authoritative.
      // oldPrice is only a display/reference price.
      const unitPrice = product.price;
      const subtotal = Number(
        (unitPrice * cartItem.qty).toFixed(2)
      );

      orderItems.push({
        productId: product.id,
        name: product.name,
        unitPrice,
        quantity: cartItem.qty,
        subtotal,
      });
    }

    const itemsTotal = Number(
      orderItems
        .reduce((sum, item) => sum + item.subtotal, 0)
        .toFixed(2)
    );

    const deliveryFee =
      itemsTotal >= FREE_DELIVERY_MIN
        ? 0
        : selectedRegion.fee;

    const total = Number(
      (itemsTotal + deliveryFee).toFixed(2)
    );

    if (!Number.isFinite(total) || total <= 0) {
      return NextResponse.json(
        { error: "Invalid order total." },
        { status: 400 }
      );
    }

    const reference = `SF-${randomBytes(12).toString("hex")}`;

    // Save the order before initializing payment.
    const order = await Order.create({
      userId: user.id,
      customerName: user.name?.trim() || "Customer",
      customerEmail: user.email,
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

    // Paystack expects the amount in pesewas.
    // Use the server-calculated order total.
    const payment = await initializePaystackPayment({
      email: user.email,
      amount: Math.round(total * 100),
      reference,
      callbackUrl: `${appUrl}/checkout/verify`,
    });

    if (payment.reference !== reference) {
      console.error("Paystack returned a mismatched reference.");

      return NextResponse.json(
        {
          error:
            "Unable to confirm payment initialization.",
        },
        { status: 502 }
      );
    }

    order.authorizationUrl = payment.authorization_url;
    await order.save();

    return NextResponse.json({
      authorizationUrl: payment.authorization_url,
      reference,
    });
  } catch (error) {
    console.error(
      "Order creation or payment initialization failed:",
      error instanceof Error ? error.message : "Unknown error"
    );

    return NextResponse.json(
      {
        error:
          "Unable to start payment. Please try again.",
      },
      { status: 500 }
    );
  }
}
