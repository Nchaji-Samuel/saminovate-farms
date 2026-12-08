"use client";

import { useCallback, useEffect, useState } from "react";

type Category = {
  _id: string;
  name: string;
  slug: string;
  tagline: string;
  emoji: string;
  imageUrl?: string;
  imagePublicId?: string;
  color: string;
  description: string;
  type: "product" | "service";
  isActive: boolean;
  showOnHomepage: boolean;
  sortOrder: number;
};

type CategoryForm = {
  name: string;
  slug: string;
  tagline: string;
  emoji: string;
  color: string;
  description: string;
  type: "product" | "service";
  isActive: boolean;
  showOnHomepage: boolean;
  sortOrder: number;
};

const emptyForm: CategoryForm = {
  name: "",
  slug: "",
  tagline: "",
  emoji: "📦",
  color: "bg-slate-700",
  description: "",
  type: "product",
  isActive: true,
  showOnHomepage: true,
  sortOrder: 0,
};

// Generate a URL-friendly slug from a category name.
function createSlug(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export default function AdminCategories() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [form, setForm] = useState<CategoryForm>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [uploadingCategoryId, setUploadingCategoryId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  // Load categories from the secured admin API.
  const loadCategories = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/admin/categories", {
        method: "GET",
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to load categories.");
      }

      setCategories(result.categories ?? []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load categories."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function fetchInitialCategories() {
      try {
        const response = await fetch("/api/admin/categories", {
          method: "GET",
          cache: "no-store",
        });

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.message || "Unable to load categories.");
        }

        if (!cancelled) {
          setCategories(result.categories ?? []);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Unable to load categories."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void fetchInitialCategories();

    return () => {
      cancelled = true;
    };
  }, []);

  // Update an individual form field.
  function updateField<K extends keyof CategoryForm>(
    field: K,
    value: CategoryForm[K]
  ) {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  }

  // Start creating a new category.
  function startNewCategory() {
    setEditingId(null);
    setForm(emptyForm);
    setError("");
    setMessage("");
  }

  // Load an existing category into the form.
  function editCategory(category: Category) {
    setEditingId(category._id);

    setForm({
      name: category.name,
      slug: category.slug,
      tagline: category.tagline || "",
      emoji: category.emoji || "📦",
      color: category.color || "bg-slate-700",
      description: category.description || "",
      type: category.type,
      isActive: category.isActive,
      showOnHomepage: category.showOnHomepage,
      sortOrder: category.sortOrder ?? 0,
    });

    setError("");
    setMessage("");

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }

  // Save a new category or update an existing one.
  async function saveCategory(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setSaving(true);
    setError("");
    setMessage("");

    const payload = {
      ...form,
      name: form.name.trim(),
      slug: form.slug.trim(),
    };

    try {
      const response = await fetch("/api/admin/categories", {
        method: editingId ? "PATCH" : "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(
          editingId
            ? {
                categoryId: editingId,
                ...payload,
              }
            : payload
        ),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to save category.");
      }

      setMessage(result.message || "Category saved successfully.");

      if (!editingId) {
        setForm(emptyForm);
      } else {
        setEditingId(null);
        setForm(emptyForm);
      }

      await loadCategories();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save category."
      );
    } finally {
      setSaving(false);
    }
  }

  // Upload or replace an individual category image.
  async function uploadCategoryImage(category: Category, file: File) {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Only JPEG, PNG and WebP images are allowed.");
      setMessage("");
      return;
    }

    if (file.size === 0 || file.size > 5 * 1024 * 1024) {
      setError("Choose an image larger than 0 and no more than 5 MB.");
      setMessage("");
      return;
    }

    setUploadingCategoryId(category._id);
    setError("");
    setMessage("");

    try {
      const formData = new FormData();
      formData.append("categoryId", category._id);
      formData.append("file", file);

      const response = await fetch("/api/admin/categories/images", {
        method: "POST",
        body: formData,
      });

      const result = await response.json();

      if (!response.ok || !result.success || !result.category) {
        throw new Error(result.message || "Unable to upload category image.");
      }

      setCategories((current) =>
        current.map((item) =>
          item._id === category._id
            ? {
                ...item,
                imageUrl: result.category.imageUrl,
                imagePublicId: result.category.imagePublicId,
              }
            : item
        )
      );

      setMessage(result.message || "Category image uploaded successfully.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to upload category image."
      );
    } finally {
      setUploadingCategoryId(null);
    }
  }

  // Delete a category only after the administrator confirms.
  async function deleteCategory(category: Category) {
    const confirmed = window.confirm(
      `Delete "${category.name}" permanently? This is only possible when no products are assigned to it.`
    );

    if (!confirmed) return;

    setDeletingId(category._id);
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/admin/categories", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          categoryId: category._id,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to delete category.");
      }

      setMessage(result.message || "Category deleted successfully.");

      if (editingId === category._id) {
        startNewCategory();
      }

      await loadCategories();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete category."
      );
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <p className="text-sm font-medium text-orange-700">
          Store configuration
        </p>

        <h1 className="mt-2 text-3xl font-bold text-gray-900">
          Category Management
        </h1>

        <p className="mt-2 text-gray-600">
          Create and organize the product and service categories displayed in
          your store.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {message && (
        <div
          role="status"
          className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700"
        >
          {message}
        </div>
      )}

      {/* Category creation and editing form. */}
      <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm sm:p-7">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-gray-900">
              {editingId ? "Edit Category" : "Add New Category"}
            </h2>

            <p className="mt-1 text-sm text-gray-500">
              Enter the category information below.
            </p>
          </div>

          {editingId && (
            <button
              type="button"
              onClick={startNewCategory}
              className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Cancel Editing
            </button>
          )}
        </div>

        <form onSubmit={saveCategory} className="space-y-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="category-name"
                className="mb-2 block text-sm font-semibold text-gray-700"
              >
                Category Name *
              </label>

              <input
                id="category-name"
                required
                maxLength={100}
                value={form.name}
                onChange={(event) => {
                  const name = event.target.value;

                  setForm((current) => ({
                    ...current,
                    name,
                    ...(!editingId
                      ? { slug: createSlug(name) }
                      : {}),
                  }));
                }}
                placeholder="e.g. Kitchen Equipment"
                className="w-full rounded-lg border border-gray-300 px-3 py-3 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100"
              />
            </div>

            <div>
              <label
                htmlFor="category-slug"
                className="mb-2 block text-sm font-semibold text-gray-700"
              >
                Category URL Slug *
              </label>

              <input
                id="category-slug"
                required
                maxLength={80}
                pattern="[a-z0-9-]+"
                value={form.slug}
                onChange={(event) =>
                  updateField("slug", event.target.value)
                }
                placeholder="kitchen-equipment"
                className="w-full rounded-lg border border-gray-300 px-3 py-3 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100"
              />

              <p className="mt-1 text-xs text-gray-500">
                Lowercase letters, numbers and hyphens only.
              </p>
            </div>

            <div>
              <label
                htmlFor="category-type"
                className="mb-2 block text-sm font-semibold text-gray-700"
              >
                Category Type
              </label>

              <select
                id="category-type"
                value={form.type}
                onChange={(event) =>
                  updateField(
                    "type",
                    event.target.value as CategoryForm["type"]
                  )
                }
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-3 outline-none focus:border-orange-500"
              >
                <option value="product">Products</option>
                <option value="service">Services</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="category-emoji"
                className="mb-2 block text-sm font-semibold text-gray-700"
              >
                Category Icon / Emoji
              </label>

              <input
                id="category-emoji"
                maxLength={20}
                value={form.emoji}
                onChange={(event) =>
                  updateField("emoji", event.target.value)
                }
                placeholder="📦"
                className="w-full rounded-lg border border-gray-300 px-3 py-3 outline-none focus:border-orange-500"
              />
            </div>

            <div>
              <label
                htmlFor="category-tagline"
                className="mb-2 block text-sm font-semibold text-gray-700"
              >
                Tagline
              </label>

              <input
                id="category-tagline"
                maxLength={100}
                value={form.tagline}
                onChange={(event) =>
                  updateField("tagline", event.target.value)
                }
                placeholder="BEST CHOICE"
                className="w-full rounded-lg border border-gray-300 px-3 py-3 outline-none focus:border-orange-500"
              />
            </div>

            <div>
              <label
                htmlFor="category-color"
                className="mb-2 block text-sm font-semibold text-gray-700"
              >
                Background Color
              </label>

              <input
                id="category-color"
                value={form.color}
                onChange={(event) =>
                  updateField("color", event.target.value)
                }
                placeholder="bg-orange-800"
                className="w-full rounded-lg border border-gray-300 px-3 py-3 outline-none focus:border-orange-500"
              />

              <p className="mt-1 text-xs text-gray-500">
                Use a Tailwind background class, such as bg-green-700.
              </p>
            </div>

            <div>
              <label
                htmlFor="category-sort"
                className="mb-2 block text-sm font-semibold text-gray-700"
              >
                Display Order
              </label>

              <input
                id="category-sort"
                type="number"
                min={0}
                step={1}
                value={form.sortOrder}
                onChange={(event) =>
                  updateField("sortOrder", Number(event.target.value))
                }
                className="w-full rounded-lg border border-gray-300 px-3 py-3 outline-none focus:border-orange-500"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="category-description"
              className="mb-2 block text-sm font-semibold text-gray-700"
            >
              Description
            </label>

            <textarea
              id="category-description"
              rows={3}
              maxLength={1000}
              value={form.description}
              onChange={(event) =>
                updateField("description", event.target.value)
              }
              placeholder="Describe the products or services in this category."
              className="w-full rounded-lg border border-gray-300 px-3 py-3 outline-none focus:border-orange-500"
            />
          </div>

          <div className="flex flex-wrap gap-x-8 gap-y-4">
            <label className="flex items-center gap-2 text-sm text-gray-700">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(event) =>
                  updateField("isActive", event.target.checked)
                }
                className="h-4 w-4 accent-orange-600"
              />
              Active category
            </label>

            <label className="flex items-center gap-2 text-sm text-gray-700">
              <input
                type="checkbox"
                checked={form.showOnHomepage}
                onChange={(event) =>
                  updateField("showOnHomepage", event.target.checked)
                }
                className="h-4 w-4 accent-orange-600"
              />
              Display on homepage
            </label>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-lg bg-orange-700 px-6 py-3 font-semibold text-white transition hover:bg-orange-800 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
          >
            {saving
              ? "Saving..."
              : editingId
                ? "Save Category Changes"
                : "Create Category"}
          </button>
        </form>
      </section>

      {/* Existing category list. */}
      <section>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-gray-900">
              Your Categories
            </h2>

            <p className="mt-1 text-sm text-gray-500">
              {categories.length} categories registered
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadCategories()}
            disabled={loading}
            className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
          >
            Refresh List
          </button>
        </div>

        {loading ? (
          <div className="rounded-xl border border-gray-200 bg-white p-8 text-center text-gray-500">
            Loading categories...
          </div>
        ) : categories.length === 0 ? (
          <div className="rounded-xl border border-gray-200 bg-white p-8 text-center text-gray-500">
            No categories found.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {categories.map((category) => (
              <article
                key={category._id}
                className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      role={category.imageUrl ? "img" : undefined}
                      aria-label={category.imageUrl ? `${category.name} category image` : undefined}
                      className={`flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl text-2xl text-white ${category.color}`}
                      style={
                        category.imageUrl
                          ? {
                              backgroundImage: `url("${category.imageUrl}")`,
                              backgroundPosition: "center",
                              backgroundSize: "cover",
                            }
                          : undefined
                      }
                    >
                      {!category.imageUrl && category.emoji}
                    </div>

                    <div className="min-w-0">
                      <h3 className="break-words font-bold text-gray-900">
                        {category.name}
                      </h3>

                      <p className="break-all text-xs text-gray-500">
                        /category/{category.slug}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${
                      category.isActive
                        ? "bg-green-100 text-green-800"
                        : "bg-gray-100 text-gray-600"
                    }`}
                  >
                    {category.isActive ? "Active" : "Inactive"}
                  </span>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
                    {category.type === "service" ? "Service" : "Product"}
                  </span>

                  <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-medium text-gray-600">
                    {category.showOnHomepage
                      ? "Homepage visible"
                      : "Hidden from homepage"}
                  </span>
                </div>

                {category.tagline && (
                  <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-orange-700">
                    {category.tagline}
                  </p>
                )}

                {category.description && (
                  <p className="mt-2 line-clamp-2 text-sm text-gray-600">
                    {category.description}
                  </p>
                )}

                <div className="mt-5 border-t border-gray-100 pt-4">
                  <label
                    htmlFor={`category-image-${category._id}`}
                    className={`inline-flex cursor-pointer items-center justify-center rounded-lg border border-orange-200 px-3 py-2 text-sm font-semibold text-orange-700 hover:bg-orange-50 ${
                      uploadingCategoryId === category._id
                        ? "cursor-not-allowed opacity-50"
                        : ""
                    }`}
                  >
                    {uploadingCategoryId === category._id
                      ? "Uploading image..."
                      : category.imageUrl
                        ? "Replace Category Image"
                        : "Upload Category Image"}
                  </label>

                  <input
                    id={`category-image-${category._id}`}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={uploadingCategoryId === category._id}
                    className="sr-only"
                    onChange={(event) => {
                      const selectedFile = event.target.files?.[0];

                      if (selectedFile) {
                        void uploadCategoryImage(category, selectedFile);
                      }

                      event.target.value = "";
                    }}
                  />

                  <p className="mt-1 text-xs text-gray-500">
                    JPEG, PNG or WebP · Maximum 5 MB
                  </p>
                </div>

                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={() => editCategory(category)}
                    className="flex-1 rounded-lg border border-orange-200 px-3 py-2 text-sm font-semibold text-orange-700 hover:bg-orange-50"
                  >
                    Edit
                  </button>

                  <button
                    type="button"
                    onClick={() => void deleteCategory(category)}
                    disabled={deletingId === category._id}
                    className="rounded-lg border border-red-200 px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                  >
                    {deletingId === category._id ? "Deleting..." : "Delete"}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
