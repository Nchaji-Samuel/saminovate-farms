
import { NextRequest, NextResponse } from "next/server";
import type { UploadApiResponse } from "cloudinary";

import { getAdminUser } from "@/lib/admin";
import { isSameOrigin } from "@/lib/security";
import { rateLimit } from "@/lib/rateLimit";
import { cloudinary } from "@/lib/cloudinary";

const MAX_FILE_SIZE = 5 * 1024 * 1024;

const ALLOWED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

const ALLOWED_KEYS = [
  "flash-deals",
  "farm-fresh",
  "delivery-info",
  "call-to-order",
  "returns",
  "gift-ideas",
  "hero-1",
  "hero-2",
  "hero-3",
  "hero-4",
];

export async function POST(request: NextRequest) {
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
        {
          success: false,
          message: "Administrator access required.",
        },
        { status: 403 }
      );
    }

    const limit = rateLimit(
      `admin-homepage-image:${admin.id}`,
      20,
      60_000
    );

    if (!limit.ok) {
      return NextResponse.json(
        {
          success: false,
          message: "Too many image uploads. Please try again later.",
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(limit.retryAfter),
          },
        }
      );
    }

    if (
      !process.env.CLOUDINARY_CLOUD_NAME ||
      !process.env.CLOUDINARY_API_KEY ||
      !process.env.CLOUDINARY_API_SECRET
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Image storage is not configured.",
        },
        { status: 503 }
      );
    }

    const formData = await request.formData();

    const keyValue = formData.get("key");
    const file = formData.get("file");
    const altValue = formData.get("alt");

    if (
      typeof keyValue !== "string" ||
      !ALLOWED_KEYS.includes(keyValue)
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid homepage image key." },
        { status: 400 }
      );
    }

    if (!(file instanceof File)) {
      return NextResponse.json(
        { success: false, message: "Select an image to upload." },
        { status: 400 }
      );
    }

    if (!ALLOWED_TYPES.includes(file.type)) {
      return NextResponse.json(
        {
          success: false,
          message: "Only JPEG, PNG and WebP images are allowed.",
        },
        { status: 400 }
      );
    }

    if (file.size === 0 || file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        {
          success: false,
          message: "Image must be larger than 0 and no more than 5 MB.",
        },
        { status: 400 }
      );
    }

    if (
      altValue !== null &&
      (
        typeof altValue !== "string" ||
        altValue.trim().length > 200
      )
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid image description." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());

    const result = await new Promise<UploadApiResponse>(
      (resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          {
            folder: "my-store/homepage",
            public_id: keyValue,
            overwrite: true,
            resource_type: "image",
            allowed_formats: ["jpg", "jpeg", "png", "webp"],
            transformation: [
              {
                width: 1600,
                height: 1600,
                crop: "limit",
                quality: "auto",
                fetch_format: "auto",
              },
            ],
          },
          (error, uploadResult) => {
            if (error) {
              reject(error);
              return;
            }

            if (!uploadResult) {
              reject(
                new Error("Cloudinary returned no upload result.")
              );
              return;
            }

            resolve(uploadResult);
          }
        );

        stream.end(buffer);
      }
    );

    return NextResponse.json(
      {
        success: true,
        message: "Homepage image uploaded successfully.",
        image: {
          key: keyValue,
          imageUrl: result.secure_url,
          publicId: result.public_id,
          alt:
            typeof altValue === "string"
              ? altValue.trim()
              : "",
        },
      },
      {
        status: 201,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error("Homepage image upload error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to upload homepage image. Please try again.",
      },
      { status: 500 }
    );
  }
}
