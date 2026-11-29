
import { NextRequest, NextResponse } from "next/server";
import type { UploadApiResponse } from "cloudinary";

import { connectDB } from "@/lib/db";
import { getAdminUser } from "@/lib/admin";
import { isSameOrigin } from "@/lib/security";
import { rateLimit } from "@/lib/rateLimit";
import { cloudinary } from "@/lib/cloudinary";
import { Product } from "@/lib/models/Product";


const MAX_FILE_SIZE = 5 * 1024 * 1024;

const ALLOWED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

export async function POST(request: NextRequest) {
  let uploadedPublicId: string | undefined;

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
      `admin-product-image:${admin.id}`,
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

    const productIdValue = formData.get("productId");
    const file = formData.get("file");
    const altValue = formData.get("alt");

    if (
      typeof productIdValue !== "string" ||
      !/^[1-9]\d*$/.test(productIdValue)
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid product ID." },
        { status: 400 }
      );
    }

    const productId = Number(productIdValue);

    if (!Number.isSafeInteger(productId)) {
      return NextResponse.json(
        { success: false, message: "Invalid product ID." },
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

    await connectDB();

    const product = await Product.findOne({ id: productId });

    if (!product) {
      return NextResponse.json(
        { success: false, message: "Product not found." },
        { status: 404 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());

    const result = await new Promise<UploadApiResponse>(
      (resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          {
            folder: "my-store/products",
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
              reject(new Error("Cloudinary returned no upload result."));
              return;
            }

            resolve(uploadResult);
          }
        );

        stream.end(buffer);
      }
    );

    uploadedPublicId = result.public_id;

    const image = {
      url: result.secure_url,
      alt:
        typeof altValue === "string" && altValue.trim()
          ? altValue.trim()
          : product.name,
      source: "cloudinary" as const,
      publicId: result.public_id,
      position: product.images.length,
    };

    product.images.push(image);

    await product.save();

    return NextResponse.json(
      {
        success: true,
        message: "Product image uploaded successfully.",
        image,
        images: product.images,
      },
      {
        status: 201,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error("Product image upload error:", error);

    if (uploadedPublicId) {
      try {
        await cloudinary.uploader.destroy(uploadedPublicId);
      } catch (cleanupError) {
        console.error("Cloudinary cleanup error:", cleanupError);
      }
    }

    return NextResponse.json(
      {
        success: false,
        message: "Unable to upload product image. Please try again.",
      },
      { status: 500 }
    );
  }
}
