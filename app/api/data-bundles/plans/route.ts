
import {
  connection,
  NextRequest,
  NextResponse,
} from "next/server";

import { connectDB } from "@/lib/db";
import { DataPlan } from "@/lib/models/DataPlan";
import { NetworkSetting } from "@/lib/models/NetworkSetting";
import { clientIp } from "@/lib/security";
import { rateLimit } from "@/lib/rateLimit";

const SUPPORTED_NETWORKS = [
  "mtn",
  "telecel",
  "airteltigo",
] as const;

const SUPPORTED_PRODUCT_TYPES = [
  "standard",
  "ishare",
  "bigtime",
] as const;

const RESPONSE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate",
  Pragma: "no-cache",
  Expires: "0",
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
    // Limit repeated public requests from the same client IP.
    const ipAddress = clientIp(request);

    const limit = rateLimit(
      `public-data-bundle-plans:${ipAddress}`,
      60,
      60_000
    );

    if (!limit.ok) {
      return jsonResponse(
        {
          success: false,
          error: "Too many requests. Please try again shortly.",
        },
        429,
        {
          "Retry-After": String(limit.retryAfter),
        }
      );
    }

    // Read and normalize the requested network and category.
    const { searchParams } = new URL(request.url);

    const network =
      searchParams.get("network")?.trim().toLowerCase();

    const productType =
      searchParams.get("productType")?.trim().toLowerCase() ||
      "standard";

    // Validate the requested network.
    if (
      !network ||
      !SUPPORTED_NETWORKS.includes(
        network as (typeof SUPPORTED_NETWORKS)[number]
      )
    ) {
      return jsonResponse(
        {
          success: false,
          error: "A valid mobile network is required.",
        },
        400
      );
    }

    // Validate the requested bundle category.
    if (
      !SUPPORTED_PRODUCT_TYPES.includes(
        productType as (typeof SUPPORTED_PRODUCT_TYPES)[number]
      )
    ) {
      return jsonResponse(
        {
          success: false,
          error: "Invalid data bundle category.",
        },
        400
      );
    }

    // MTN and Telecel only support standard bundles.
    if (
      (network === "mtn" || network === "telecel") &&
      productType !== "standard"
    ) {
      return jsonResponse(
        {
          success: false,
          error:
            "This bundle category is not available on this network.",
        },
        400
      );
    }

    // AirtelTigo customers must select iShare or BigTime.
    if (
      network === "airteltigo" &&
      productType === "standard"
    ) {
      return jsonResponse(
        {
          success: false,
          error:
            "Please select AirtelTigo iShare or BigTime.",
        },
        400
      );
    }

    await connectDB();

    // Confirm that the requested network is enabled.
    const networkSetting = await NetworkSetting.findOne({
      _id: network,
      enabled: true,
    })
      .select("_id displayName enabled logoUrl")
      .lean();

    if (!networkSetting) {
      return jsonResponse(
        {
          success: false,
          error:
            "This mobile network is currently unavailable.",
        },
        404
      );
    }

    // Retrieve only plans customers are allowed to purchase.
    const plans = await DataPlan.find()
      .where("network")
      .equals(network)
      .where("productType")
      .equals(productType)
      .where("enabled")
      .equals(true)
      .where("available")
      .equals(true)
      .or([
        { stock: null },
        { stock: { $exists: false } },
        { stock: { $gt: 0 } },
      ])
      .select("_id network productType sizeLabel sizeMB price")
      .sort({ sizeMB: 1 })
      .lean();

    return jsonResponse({
      success: true,
      network: {
        id: networkSetting._id,
        name: networkSetting.displayName,
        logoUrl: networkSetting.logoUrl,
      },
      productType,
      plans,
    });
  } catch (error) {
    console.error(
      "Customer Data Bundle plans error:",
      error instanceof Error
        ? error.message
        : "Unknown error"
    );

    return jsonResponse(
      {
        success: false,
        error:
          "Unable to load data bundles. Please try again.",
      },
      500
    );
  }
}
