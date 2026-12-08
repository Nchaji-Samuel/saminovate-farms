// Import Next.js request and response utilities.
import { NextRequest, NextResponse } from "next/server";

// Import the Cloudinary upload response type.
import type { UploadApiResponse } from "cloudinary";

// Import administrator authentication, security and upload utilities.
import { getAdminUser } from "@/lib/admin";
import { isSameOrigin } from "@/lib/security";
import { rateLimit } from "@/lib/rateLimit";
import { cloudinary } from "@/lib/cloudinary";

// Restrict uploaded image files to 5 MB.
const MAX_FILE_SIZE = 5 * 1024 * 1024;

// Allow only JPEG, PNG and WebP images.
const ALLOWED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

// Define every image key accepted by the homepage upload endpoint.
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
  "phones-tablets",
  "appliances",
  "health-beauty",
  "tvs-audio",
  "computing",
  "electronics",
  "farm-groceries",
  "home-office",
  "fashion",
  "kids-babies",
  "sports-fitness",
  "auto-mobiles",
  "data-airtime",

  // Permit uploads for the four Data Bundles network images.
  "data-mtn",
  "data-telecel",
  "data-airteltigo-ishare",
  "data-airteltigo-bigtime",
];

// Upload a homepage image to Cloudinary.
export async function POST(request: NextRequest) {
  try {
    // Reject requests from an untrusted origin.
    if (!isSameOrigin(request)) {
      return NextResponse.json(
        { success: false, message: "Invalid request origin." },
        { status: 403 }
      );
    }

    // Require administrator access.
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

    // Limit the number of image uploads per administrator.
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

    // Confirm that Cloudinary environment variables are configured.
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

    // Read the submitted image form.
    const formData = await request.formData();

    const keyValue = formData.get("key");
    const file = formData.get("file");
    const altValue = formData.get("alt");

    // Validate the requested homepage image slot.
    if (
      typeof keyValue !== "string" ||
      !ALLOWED_KEYS.includes(keyValue)
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid homepage image key." },
        { status: 400 }
      );
    }

    // Confirm that a file was supplied.
    if (!(file instanceof File)) {
      return NextResponse.json(
        { success: false, message: "Select an image to upload." },
        { status: 400 }
      );
    }

    // Reject unsupported image formats.
    if (!ALLOWED_TYPES.includes(file.type)) {
      return NextResponse.json(
        {
          success: false,
          message: "Only JPEG, PNG and WebP images are allowed.",
        },
        { status: 400 }
      );
    }

    // Reject empty images and images larger than 5 MB.
    if (file.size === 0 || file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        {
          success: false,
          message: "Image must be larger than 0 and no more than 5 MB.",
        },
        { status: 400 }
      );
    }

    // Validate the image description.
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

    // Convert the uploaded image into a buffer for Cloudinary.
    const buffer = Buffer.from(await file.arrayBuffer());

    // Upload the image using its unique homepage slot key.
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

        // Send the image buffer to Cloudinary.
        stream.end(buffer);
      }
    );

    // Return the uploaded image details to the admin dashboard.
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
    // Record unexpected upload errors for troubleshooting.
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