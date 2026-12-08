import { NextRequest, NextResponse } from "next/server";
import { revalidateTag } from "next/cache";

import { connectDB } from "@/lib/db";
import { getAdminUser } from "@/lib/admin";
import { isSameOrigin } from "@/lib/security";
import { rateLimit } from "@/lib/rateLimit";
import { ReturnsPolicy } from "@/lib/models/ReturnsPolicy";

const TEXT_LIMITS = {
  title: 120,
  intro: 500,
  returnSectionHeading: 150,
  returnWindowDays: 10,
  excludedSectionHeading: 150,
  excludedItemsText: 3000,
  excludedReportText: 1000,
  howToReturnHeading: 150,
  contactInstruction: 1000,
  returnInstruction: 1000,
  refundsHeading: 150,
  refundProcessingDays: 10,
} as const;

const STRING_FIELDS = Object.keys(TEXT_LIMITS) as Array<
  keyof typeof TEXT_LIMITS
>;

type PolicyInput = {
  [K in keyof typeof TEXT_LIMITS]: string;
} & {
  returnReasons: string[];
};

function validatePolicy(value: unknown): value is PolicyInput {
  if (!value || typeof value !== "object") return false;

  const data = value as Record<string, unknown>;

  for (const field of STRING_FIELDS) {
    const fieldValue = data[field];

    if (
      typeof fieldValue !== "string" ||
      fieldValue.length > TEXT_LIMITS[field]
    ) {
      return false;
    }
  }

  if (
    !Array.isArray(data.returnReasons) ||
    data.returnReasons.length > 20 ||
    !data.returnReasons.every(
      (reason) =>
        typeof reason === "string" &&
        reason.trim().length > 0 &&
        reason.length <= 300
    )
  ) {
    return false;
  }

  return (
    typeof data.title === "string" &&
    data.title.trim().length > 0 &&
    typeof data.returnSectionHeading === "string" &&
    data.returnSectionHeading.trim().length > 0 &&
    typeof data.excludedSectionHeading === "string" &&
    data.excludedSectionHeading.trim().length > 0 &&
    typeof data.howToReturnHeading === "string" &&
    data.howToReturnHeading.trim().length > 0 &&
    typeof data.refundsHeading === "string" &&
    data.refundsHeading.trim().length > 0
  );
}

export async function GET() {
  try {
    const admin = await getAdminUser();

    if (!admin) {
      return NextResponse.json(
        { success: false, message: "Administrator access required." },
        { status: 403 }
      );
    }

    await connectDB();

    const settings = await ReturnsPolicy.findByIdAndUpdate(
      "returns-policy",
      {},
      { new: true, upsert: true, setDefaultsOnInsert: true }
    ).lean();

    return NextResponse.json(
      { success: true, settings },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Returns policy fetch error:", error);

    return NextResponse.json(
      { success: false, message: "Unable to load returns policy." },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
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
      `admin-returns-policy:${admin.id}`,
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
          headers: { "Retry-After": String(limit.retryAfter) },
        }
      );
    }

    const body: unknown = await request.json();

    if (!validatePolicy(body)) {
      return NextResponse.json(
        { success: false, message: "Please check the policy fields and try again." },
        { status: 400 }
      );
    }

    await connectDB();

    const update: Record<string, unknown> = {};

    for (const field of STRING_FIELDS) {
      update[field] = body[field].trim();
    }

    update.returnReasons = body.returnReasons.map((reason) =>
      reason.trim()
    );

    const settings = await ReturnsPolicy.findByIdAndUpdate(
      "returns-policy",
      { $set: update },
      {
        new: true,
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      }
    ).lean();

    revalidateTag("returns-policy", "seconds");

    return NextResponse.json(
      {
        success: true,
        message: "Returns policy saved successfully.",
        settings,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Returns policy save error:", error);

    return NextResponse.json(
      { success: false, message: "Unable to save returns policy." },
      { status: 500 }
    );
  }
}
