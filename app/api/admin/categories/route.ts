import mongoose from "mongoose";
import { connection, NextRequest, NextResponse } from "next/server";

import { connectDB } from "@/lib/db";
import { getAdminUser } from "@/lib/admin";
import { isSameOrigin } from "@/lib/security";
import { rateLimit } from "@/lib/rateLimit";
import { Category } from "@/lib/models/Category";
import { Product } from "@/lib/models/Product";
import { ensureDefaultCategories } from "@/lib/categories";

// Return consistent API responses without browser or intermediary caching.
function noStoreResponse(data: Record<string, unknown>, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}

// Validate a category slug.
function isValidSlug(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[a-z0-9-]{1,80}$/.test(value)
  );
}

// Validate a category name.
function isValidName(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.trim().length >= 2 &&
    value.trim().length <= 100
  );
}

// Verify administrator access and apply a request limit.
async function authorizeAdmin(request: NextRequest, action: string) {
  if (!isSameOrigin(request)) {
    return {
      admin: null,
      response: noStoreResponse(
        { success: false, message: "Invalid request origin." },
        403
      ),
    };
  }

  const admin = await getAdminUser();

  if (!admin) {
    return {
      admin: null,
      response: noStoreResponse(
        { success: false, message: "Administrator access required." },
        403
      ),
    };
  }

  const limit = rateLimit(
    `admin-category-${action}:${admin.id}`,
    20,
    60_000
  );

  if (!limit.ok) {
    return {
      admin: null,
      response: NextResponse.json(
        {
          success: false,
          message: "Too many requests. Please try again later.",
        },
        {
          status: 429,
          headers: {
            "Cache-Control": "no-store",
            "Retry-After": String(limit.retryAfter),
          },
        }
      ),
    };
  }

  return { admin, response: null };
}

// GET: Retrieve all categories for the admin dashboard.
export async function GET() {
  await connection();

  try {
    const admin = await getAdminUser();

    if (!admin) {
      return noStoreResponse(
        { success: false, message: "Administrator access required." },
        403
      );
    }

    await connectDB();

    // Seed original categories only when they do not already exist.
    await ensureDefaultCategories();

    const categories = await Category.find({})
      .sort({ sortOrder: 1, name: 1 })
      .lean();

    return noStoreResponse({
      success: true,
      categories: categories.map((category) => ({
        ...category,
        _id: String(category._id),
      })),
    });
  } catch (error) {
    console.error(
      "Admin categories retrieval error:",
      error instanceof Error ? error.message : "Unknown error"
    );

    return noStoreResponse(
      { success: false, message: "Unable to retrieve categories." },
      500
    );
  }
}

// POST: Create a new category.
export async function POST(request: NextRequest) {
  try {
    const authorization = await authorizeAdmin(request, "create");

    if (authorization.response) {
      return authorization.response;
    }

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return noStoreResponse(
        { success: false, message: "Invalid JSON body." },
        400
      );
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return noStoreResponse(
        { success: false, message: "Invalid category information." },
        400
      );
    }

    const data = body as Record<string, unknown>;

    const name = data.name;
    const slug = data.slug;
    const type = data.type ?? "product";
    const tagline = data.tagline ?? "";
    const emoji = data.emoji ?? "📦";
    const color = data.color ?? "bg-slate-700";
    const description = data.description ?? "";
    const isActive = data.isActive ?? true;
    const showOnHomepage = data.showOnHomepage ?? true;
    const sortOrder = data.sortOrder ?? 0;

    if (!isValidName(name)) {
      return noStoreResponse(
        { success: false, message: "Category name must be 2-100 characters." },
        400
      );
    }

    if (!isValidSlug(slug)) {
      return noStoreResponse(
        {
          success: false,
          message: "Use a valid lowercase category URL slug.",
        },
        400
      );
    }

    if (type !== "product" && type !== "service") {
      return noStoreResponse(
        { success: false, message: "Select a valid category type." },
        400
      );
    }

    if (
      typeof tagline !== "string" ||
      tagline.length > 100 ||
      typeof emoji !== "string" ||
      emoji.length > 20 ||
      typeof color !== "string" ||
      !/^[a-z0-9-]{1,80}$/.test(color) ||
      typeof description !== "string" ||
      description.length > 1000 ||
      typeof isActive !== "boolean" ||
      typeof showOnHomepage !== "boolean" ||
      typeof sortOrder !== "number" ||
      !Number.isInteger(sortOrder) ||
      sortOrder < 0
    ) {
      return noStoreResponse(
        { success: false, message: "One or more category fields are invalid." },
        400
      );
    }

    await connectDB();

    const existingCategory = await Category.findOne({ slug })
      .select("_id")
      .lean();

    if (existingCategory) {
      return noStoreResponse(
        { success: false, message: "That category URL slug already exists." },
        409
      );
    }

    const category = await Category.create({
      name: name.trim(),
      slug,
      type,
      tagline: tagline.trim(),
      emoji: emoji.trim(),
      color,
      description: description.trim(),
      isActive,
      showOnHomepage,
      sortOrder,
    });

    return noStoreResponse(
      {
        success: true,
        message: "Category created successfully.",
        category: {
          ...category.toObject(),
          _id: String(category._id),
        },
      },
      201
    );
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === 11000
    ) {
      return noStoreResponse(
        { success: false, message: "That category URL slug already exists." },
        409
      );
    }

    console.error(
      "Admin category creation error:",
      error instanceof Error ? error.message : "Unknown error"
    );

    return noStoreResponse(
      { success: false, message: "Unable to create category." },
      500
    );
  }
}

// PATCH: Edit an existing category.
export async function PATCH(request: NextRequest) {
  try {
    const authorization = await authorizeAdmin(request, "update");

    if (authorization.response) {
      return authorization.response;
    }

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return noStoreResponse(
        { success: false, message: "Invalid JSON body." },
        400
      );
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return noStoreResponse(
        { success: false, message: "Invalid category information." },
        400
      );
    }

    const data = body as Record<string, unknown>;
    const categoryId = data.categoryId;

    if (
      typeof categoryId !== "string" ||
      !mongoose.isValidObjectId(categoryId)
    ) {
      return noStoreResponse(
        { success: false, message: "Invalid category ID." },
        400
      );
    }

    const updates: Record<string, unknown> = {};

    if ("name" in data) {
      if (!isValidName(data.name)) {
        return noStoreResponse(
          { success: false, message: "Category name must be 2-100 characters." },
          400
        );
      }

      updates.name = data.name.trim();
    }

    if ("slug" in data) {
      if (!isValidSlug(data.slug)) {
        return noStoreResponse(
          { success: false, message: "Invalid category URL slug." },
          400
        );
      }

      updates.slug = data.slug;
    }

    if ("type" in data) {
      if (data.type !== "product" && data.type !== "service") {
        return noStoreResponse(
          { success: false, message: "Invalid category type." },
          400
        );
      }

      updates.type = data.type;
    }

    if ("tagline" in data) {
      if (typeof data.tagline !== "string" || data.tagline.length > 100) {
        return noStoreResponse(
          { success: false, message: "Tagline cannot exceed 100 characters." },
          400
        );
      }

      updates.tagline = data.tagline.trim();
    }

    if ("emoji" in data) {
      if (typeof data.emoji !== "string" || data.emoji.length > 20) {
        return noStoreResponse(
          { success: false, message: "Invalid category icon." },
          400
        );
      }

      updates.emoji = data.emoji.trim();
    }

    if ("color" in data) {
      if (
        typeof data.color !== "string" ||
        !/^[a-z0-9-]{1,80}$/.test(data.color)
      ) {
        return noStoreResponse(
          { success: false, message: "Invalid category color." },
          400
        );
      }

      updates.color = data.color;
    }

    if ("description" in data) {
      if (
        typeof data.description !== "string" ||
        data.description.length > 1000
      ) {
        return noStoreResponse(
          { success: false, message: "Description cannot exceed 1000 characters." },
          400
        );
      }

      updates.description = data.description.trim();
    }

    for (const field of ["isActive", "showOnHomepage"] as const) {
      if (field in data) {
        if (typeof data[field] !== "boolean") {
          return noStoreResponse(
            { success: false, message: `Invalid value for ${field}.` },
            400
          );
        }

        updates[field] = data[field];
      }
    }

    if ("sortOrder" in data) {
      if (
        typeof data.sortOrder !== "number" ||
        !Number.isInteger(data.sortOrder) ||
        data.sortOrder < 0
      ) {
        return noStoreResponse(
          { success: false, message: "Sort order must be zero or greater." },
          400
        );
      }

      updates.sortOrder = data.sortOrder;
    }

    if (Object.keys(updates).length === 0) {
      return noStoreResponse(
        { success: false, message: "No category changes were supplied." },
        400
      );
    }

    await connectDB();

    const existingCategory = await Category.findById(categoryId).lean();

    if (!existingCategory) {
      return noStoreResponse(
        { success: false, message: "Category not found." },
        404
      );
    }

    const assignedProducts = await Product.countDocuments({
      category: existingCategory.slug,
    });

    // Do not change a slug while products still reference the old slug.
    if (
      typeof updates.slug === "string" &&
      updates.slug !== existingCategory.slug &&
      assignedProducts > 0
    ) {
      return noStoreResponse(
        {
          success: false,
          message:
            "This category has assigned products. Move those products to another category before changing its URL slug.",
        },
        409
      );
    }

    // Prevent hiding a category while products still depend on it.
    if (updates.isActive === false && existingCategory.isActive && assignedProducts > 0) {
      return noStoreResponse(
        {
          success: false,
          message:
            "Move or archive all products in this category before deactivating it.",
        },
        409
      );
    }

    if (
      typeof updates.slug === "string" &&
      updates.slug !== existingCategory.slug
    ) {
      const duplicate = await Category.findOne({
        slug: updates.slug,
        _id: { $ne: existingCategory._id },
      })
        .select("_id")
        .lean();

      if (duplicate) {
        return noStoreResponse(
          { success: false, message: "That category URL slug already exists." },
          409
        );
      }
    }

    const updatedCategory = await Category.findByIdAndUpdate(
      categoryId,
      { $set: updates },
      { new: true, runValidators: true }
    ).lean();

    if (!updatedCategory) {
      return noStoreResponse(
        { success: false, message: "Category could not be updated." },
        404
      );
    }

    return noStoreResponse({
      success: true,
      message: "Category updated successfully.",
      category: {
        ...updatedCategory,
        _id: String(updatedCategory._id),
      },
    });
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === 11000
    ) {
      return noStoreResponse(
        { success: false, message: "That category URL slug already exists." },
        409
      );
    }

    console.error(
      "Admin category update error:",
      error instanceof Error ? error.message : "Unknown error"
    );

    return noStoreResponse(
      { success: false, message: "Unable to update category." },
      500
    );
  }
}

// DELETE: Permanently delete a category only when no products reference it.
export async function DELETE(request: NextRequest) {
  try {
    const authorization = await authorizeAdmin(request, "delete");

    if (authorization.response) {
      return authorization.response;
    }

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return noStoreResponse(
        { success: false, message: "Invalid JSON body." },
        400
      );
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return noStoreResponse(
        { success: false, message: "Invalid request data." },
        400
      );
    }

    const categoryId = (body as Record<string, unknown>).categoryId;

    if (
      typeof categoryId !== "string" ||
      !mongoose.isValidObjectId(categoryId)
    ) {
      return noStoreResponse(
        { success: false, message: "Invalid category ID." },
        400
      );
    }

    await connectDB();

    const category = await Category.findById(categoryId).lean();

    if (!category) {
      return noStoreResponse(
        { success: false, message: "Category not found." },
        404
      );
    }

    const assignedProducts = await Product.countDocuments({
      category: category.slug,
    });

    if (assignedProducts > 0) {
      return noStoreResponse(
        {
          success: false,
          message:
            `This category still has ${assignedProducts} assigned product(s). Move or archive them before deleting the category.`,
        },
        409
      );
    }

    await Category.findByIdAndDelete(categoryId);

    return noStoreResponse({
      success: true,
      message: "Category deleted successfully.",
    });
  } catch (error) {
    console.error(
      "Admin category deletion error:",
      error instanceof Error ? error.message : "Unknown error"
    );

    return noStoreResponse(
      { success: false, message: "Unable to delete category." },
      500
    );
  }
}
