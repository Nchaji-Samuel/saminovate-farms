import { NextRequest, NextResponse } from "next/server";
import { revalidateTag } from "next/cache";

import { connectDB } from "@/lib/db";
import { getAdminUser } from "@/lib/admin";
import { isSameOrigin } from "@/lib/security";
import { rateLimit } from "@/lib/rateLimit";
import { FooterSettings } from "@/lib/models/FooterSettings";

const MAX_COLUMNS = 6;
const MAX_LINKS_PER_COLUMN = 12;

type FooterLinkInput = { label: string; href: string };
type FooterColumnInput = { title: string; links: FooterLinkInput[] };

function isValidLink(value: unknown): value is FooterLinkInput {
  if (!value || typeof value !== "object") return false;

  const link = value as Record<string, unknown>;

  return (
    typeof link.label === "string" &&
    link.label.trim().length > 0 &&
    link.label.length <= 100 &&
    typeof link.href === "string" &&
    link.href.trim().length > 0 &&
    link.href.length <= 300 &&
    (link.href.startsWith("/") || link.href.startsWith("https://"))
  );
}

function isValidColumn(value: unknown): value is FooterColumnInput {
  if (!value || typeof value !== "object") return false;

  const column = value as Record<string, unknown>;

  return (
    typeof column.title === "string" &&
    column.title.trim().length > 0 &&
    column.title.length <= 100 &&
    Array.isArray(column.links) &&
    column.links.length <= MAX_LINKS_PER_COLUMN &&
    column.links.every((link) => isValidLink(link))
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

    // Ensure a settings document exists from the very first admin visit.
    const settings = await FooterSettings.findByIdAndUpdate(
      "footer",
      {},
      { new: true, upsert: true, setDefaultsOnInsert: true }
    ).lean();

    return NextResponse.json(
      { success: true, settings },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Footer settings fetch error:", error);

    return NextResponse.json(
      { success: false, message: "Unable to load footer settings." },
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
      `admin-footer-settings:${admin.id}`,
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

    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { success: false, message: "Invalid settings data." },
        { status: 400 }
      );
    }

    const data = body as Record<string, unknown>;

    if (
      typeof data.storeName !== "string" ||
      data.storeName.trim().length === 0 ||
      data.storeName.length > 100
    ) {
      return NextResponse.json(
        { success: false, message: "Enter a valid store name." },
        { status: 400 }
      );
    }

    if (
      typeof data.storeDescription !== "string" ||
      data.storeDescription.length > 300
    ) {
      return NextResponse.json(
        { success: false, message: "Store description is too long." },
        { status: 400 }
      );
    }

    if (
      typeof data.phone !== "string" ||
      data.phone.trim().length === 0 ||
      data.phone.length > 30
    ) {
      return NextResponse.json(
        { success: false, message: "Enter a valid phone number." },
        { status: 400 }
      );
    }

    if (
      typeof data.email !== "string" ||
      data.email.trim().length === 0 ||
      data.email.length > 254
    ) {
      return NextResponse.json(
        { success: false, message: "Enter a valid email address." },
        { status: 400 }
      );
    }

    if (
      !Array.isArray(data.columns) ||
      data.columns.length === 0 ||
      data.columns.length > MAX_COLUMNS ||
      !data.columns.every((column) => isValidColumn(column))
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid footer link columns." },
        { status: 400 }
      );
    }

    await connectDB();

    const settings = await FooterSettings.findByIdAndUpdate(
      "footer",
      {
        $set: {
          storeName: data.storeName.trim(),
          storeDescription: data.storeDescription.trim(),
          phone: data.phone.trim(),
          email: data.email.trim(),
          columns: data.columns,
        },
      },
      {
        new: true,
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      }
    ).lean();

    // Invalidate the cached footer data immediately, so this change is
    // visible on the live storefront right away instead of waiting for
    // the 60-second cache window to expire.
       revalidateTag("footer-settings", "seconds");

    return NextResponse.json(
      {
        success: true,
        message: "Footer settings saved successfully.",
        settings,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Footer settings save error:", error);

    return NextResponse.json(
      { success: false, message: "Unable to save footer settings." },
      { status: 500 }
    );
  }
}