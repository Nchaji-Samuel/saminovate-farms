
import mongoose from "mongoose";
import {
  connection,
  NextRequest,
  NextResponse,
} from "next/server";

import { connectDB } from "@/lib/db";
import { getAdminUser } from "@/lib/admin";
import { isSameOrigin, clientIp } from "@/lib/security";
import { rateLimit } from "@/lib/rateLimit";
import { Product } from "@/lib/models/Product";

const MAX_BODY_SIZE = 8 * 1024;

type ImageManagementRequest = {
  productId: string;
  imageId: string;
  action?: unknown;
};

function jsonResponse(
  body: Record<string, unknown>,
  status = 200,
  retryAfter?: number
) {
  const headers = new Headers({
    "Cache-Control": "no-store, no-cache, must-revalidate",
    Pragma: "no-cache",
    Expires: "0",
  });

  if (retryAfter !== undefined) {
    headers.set("Retry-After", String(retryAfter));
  }

  return NextResponse.json(body, { status, headers });
}

async function authorize(request: NextRequest) {
  if (!isSameOrigin(request)) {
    return {
      response: jsonResponse(
        { success: false, message: "Invalid request origin." },
        403
      ),
    };
  }

  const admin = await getAdminUser();

  if (!admin) {
    return {
      response: jsonResponse(
        { success: false, message: "Administrator access required." },
        403
      ),
    };
  }

  const limit = rateLimit(
    `admin-product-image-manage:${admin.id}:${clientIp(request)}`,
    60,
    60_000
  );

  if (!limit.ok) {
    return {
      response: jsonResponse(
        {
          success: false,
          message:
            "Too many image-management requests. Please try again later.",
        },
        429,
        limit.retryAfter
      ),
    };
  }

  return { admin };
}

async function readRequest(
  request: NextRequest
): Promise<ImageManagementRequest | null> {
  const contentType = request.headers
    .get("content-type")
    ?.split(";")[0]
    .trim()
    .toLowerCase();

  if (contentType !== "application/json") {
    return null;
  }

  const contentLength = request.headers.get("content-length");

  if (contentLength !== null) {
    if (!/^\d+$/.test(contentLength)) return null;

    const length = Number(contentLength);

    if (!Number.isSafeInteger(length) || length > MAX_BODY_SIZE) {
      return null;
    }
  }

  if (!request.body) return null;

  try {
    const reader = request.body.getReader();
    const chunks: Uint8Array[] = [];
    let totalSize = 0;

    while (true) {
      const { done, value } = await reader.read();

      if (done) break;

      totalSize += value.byteLength;

      if (totalSize > MAX_BODY_SIZE) {
        await reader.cancel();
        return null;
      }

      chunks.push(value);
    }

    const bodyBytes = new Uint8Array(totalSize);
    let offset = 0;

    for (const chunk of chunks) {
      bodyBytes.set(chunk, offset);
      offset += chunk.byteLength;
    }

    const bodyText = new TextDecoder("utf-8", {
      fatal: true,
    }).decode(bodyBytes);

    const body: unknown = JSON.parse(bodyText);

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body)
    ) {
      return null;
    }

    const data = body as Record<string, unknown>;

    const allowedFields = new Set([
      "productId",
      "imageId",
      "action",
    ]);

    if (Object.keys(data).some((key) => !allowedFields.has(key))) {
      return null;
    }

    if (
      typeof data.productId !== "string" ||
      !/^[a-f\d]{24}$/i.test(data.productId) ||
      typeof data.imageId !== "string" ||
      !/^[a-f\d]{24}$/i.test(data.imageId)
    ) {
      return null;
    }

    return {
      productId: data.productId,
      imageId: data.imageId,
      action: data.action,
    };
  } catch {
    return null;
  }
}

function serializeImages(
  images: Array<{
    _id: mongoose.Types.ObjectId;
    url: string;
    alt?: string | null;
    source: string;
    publicId?: string | null;
    position?: number;
  }>
) {
  return images.map((image) => ({
    _id: String(image._id),
    url: image.url,
    alt: image.alt,
    source: image.source,
    publicId: image.publicId,
    position: image.position,
  }));
}

export async function PATCH(request: NextRequest) {
  await connection();

  try {
    const auth = await authorize(request);

    if ("response" in auth) {
      return auth.response;
    }

    const data = await readRequest(request);

    if (
      !data ||
      (data.action !== "left" && data.action !== "right")
    ) {
      return jsonResponse(
        {
          success: false,
          message: "Invalid image-management request.",
        },
        400
      );
    }

    await connectDB();

    const product = await Product.findById(data.productId);

    if (!product) {
      return jsonResponse(
        { success: false, message: "Product not found." },
        404
      );
    }

    const imageIndex = product.images.findIndex(
      (image) => String(image._id) === data.imageId
    );

    if (imageIndex === -1) {
      return jsonResponse(
        {
          success: false,
          message: "Image not found on this product.",
        },
        404
      );
    }

    const targetIndex =
      data.action === "left"
        ? imageIndex - 1
        : imageIndex + 1;

    if (
      targetIndex < 0 ||
      targetIndex >= product.images.length
    ) {
      return jsonResponse(
        {
          success: false,
          message:
            "The image is already at that end of the gallery.",
        },
        400
      );
    }

    const images = product.images;
    const movedImages = images.splice(imageIndex, 1);

    images.splice(targetIndex, 0, movedImages[0]);

    images.forEach((image, index) => {
      image.position = index;
    });

    await product.save();

    return jsonResponse({
      success: true,
      message: "Product image order updated.",
      images: serializeImages(product.images),
    });
  } catch (error) {
    console.error(
      "Product image reorder error:",
      error instanceof Error ? error.message : "Unknown error"
    );

    return jsonResponse(
      {
        success: false,
        message: "Unable to reorder product image.",
      },
      500
    );
  }
}

export async function DELETE(request: NextRequest) {
  await connection();

  try {
    const auth = await authorize(request);

    if ("response" in auth) {
      return auth.response;
    }

    const data = await readRequest(request);

    if (!data) {
      return jsonResponse(
        {
          success: false,
          message: "Invalid image-removal request.",
        },
        400
      );
    }

    await connectDB();

    const product = await Product.findById(data.productId);

    if (!product) {
      return jsonResponse(
        { success: false, message: "Product not found." },
        404
      );
    }

    const imageIndex = product.images.findIndex(
      (image) => String(image._id) === data.imageId
    );

    if (imageIndex === -1) {
      return jsonResponse(
        {
          success: false,
          message: "Image not found on this product.",
        },
        404
      );
    }

    product.images.splice(imageIndex, 1);

    product.images.forEach((image, index) => {
      image.position = index;
    });

    await product.save();

    return jsonResponse({
      success: true,
      message:
        "Image removed from this product. The stored image file was preserved.",
      images: serializeImages(product.images),
    });
  } catch (error) {
    console.error(
      "Product image removal error:",
      error instanceof Error ? error.message : "Unknown error"
    );

    return jsonResponse(
      {
        success: false,
        message: "Unable to remove product image.",
      },
      500
    );
  }
}
