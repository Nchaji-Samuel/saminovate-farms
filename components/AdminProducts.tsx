"use client";

import SafeImage from "./SafeImage";
import { REGIONS } from "@/lib/delivery";
import { getDistrictsForRegion } from "@/lib/data/ghana-districts";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";

const REGION_NAMES = REGIONS.map((region) => region.name);

type ProductImage = {
  _id: string;
  url: string;
  alt?: string;
  publicId?: string;
  position?: number;
};

type DeliveryDistrict = {
  region: string;
  districts: string[];
};

type Product = {
  _id: string;
  id: number;
  name: string;
  description?: string;
  category: string;
  price: number;
  oldPrice?: number;
  stock: number;
  status: "active" | "inactive" | "archived";
  featured?: boolean;
  trending?: boolean;
  topSelling?: boolean;
  images?: ProductImage[];
  deliveryRegions?: string[];
  deliveryDistricts?: DeliveryDistrict[];
};

type Pagination = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

type ProductForm = {
  name: string;
  description: string;
  category: string;
  price: string;
  oldPrice: string;
  stock: string;
  status: "active" | "inactive" | "archived";
  deliveryRegions: string[];
  deliveryDistricts: Record<string, string[]>;
  featured: boolean;
  trending: boolean;
  topSelling: boolean;
};

type AdminCategory = {
  _id: string;
  name: string;
  slug: string;
  type: "product" | "service";
  isActive: boolean;
};

function createDefaultDeliveryDistricts(
  regions: string[]
): Record<string, string[]> {
  return Object.fromEntries(
    regions.map((region) => [
      region,
      getDistrictsForRegion(region),
    ])
  );
}

function convertDeliveryDistricts(
  regions: string[],
  coverage?: DeliveryDistrict[]
): Record<string, string[]> {
  const result: Record<string, string[]> = {};

  for (const region of regions) {
    const existing = coverage?.find(
      (item) => item.region === region
    );

    // Products without district restrictions retain
    // their previous region-wide delivery behaviour.
    result[region] =
      existing && Array.isArray(existing.districts)
        ? [...existing.districts]
        : getDistrictsForRegion(region);
  }

  return result;
}

const emptyForm: ProductForm = {
  name: "",
  description: "",
  category: "",
  price: "",
  oldPrice: "",
  stock: "",
  status: "active",
  deliveryRegions: [...REGION_NAMES],
  deliveryDistricts: createDefaultDeliveryDistricts(REGION_NAMES),
  featured: false,
  trending: false,
  topSelling: false,
};

const MAX_FILE_SIZE = 5 * 1024 * 1024;

const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

function LocalImagePreview({ file }: { file: File }) {
  const imageRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const imageUrl = URL.createObjectURL(file);

    if (imageRef.current) {
      imageRef.current.src = imageUrl;
    }

    return () => {
      URL.revokeObjectURL(imageUrl);
    };
  }, [file]);

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={imageRef}
      alt={file.name}
      className="h-20 w-full rounded object-cover"
    />
  );
}

export default function AdminProducts() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [categoryError, setCategoryError] = useState("");
  const [pagination, setPagination] = useState<Pagination | null>(null);

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  // Use MongoDB _id for reliable editing.
  const [editingProduct, setEditingProduct] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  const [form, setForm] = useState<ProductForm>({
    ...emptyForm,
    deliveryRegions: [...REGION_NAMES],
    deliveryDistricts: createDefaultDeliveryDistricts(REGION_NAMES),
  });

  const [saving, setSaving] = useState(false);
  const [archivingId, setArchivingId] = useState<string | null>(null);

  const [uploadingImages, setUploadingImages] = useState(false);
  const [managingImageId, setManagingImageId] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState("");
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);

  const imageInputRef = useRef<HTMLInputElement>(null);

  const currentEditingProduct = products.find(
    (product) => product._id === editingProduct
  );

  const loadProducts = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams({
        search,
        status,
        page: String(page),
        limit: "20",
      });

      const response = await fetch(
        `/api/admin/products?${params.toString()}`,
        {
          credentials: "same-origin",
          cache: "no-store",
          signal,
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to load products.");
      }

      setProducts(data.products);
      setPagination(data.pagination);
    } catch (err) {
      if (err instanceof Error && err.name !== "AbortError") {
        setError(err.message);
      }
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  }, [search, status, page]);

  useEffect(() => {
    const controller = new AbortController();

    void Promise.resolve().then(() => {
      if (!controller.signal.aborted) {
        return loadProducts(controller.signal);
      }
    });

    return () => {
      controller.abort();
    };
  }, [loadProducts]);

  useEffect(() => {
    const controller = new AbortController();

    async function loadCategories() {
      try {
        const response = await fetch("/api/admin/categories", {
          credentials: "same-origin",
          cache: "no-store",
          signal: controller.signal,
        });

        const data = await response.json();

        if (
          !response.ok ||
          !data.success ||
          !Array.isArray(data.categories)
        ) {
          throw new Error(
            data.message || "Unable to load product categories."
          );
        }

        setCategories(
          data.categories.filter(
            (category: AdminCategory) => category.type === "product"
          )
        );
        setCategoryError("");
      } catch (err) {
        if (err instanceof Error && err.name !== "AbortError") {
          setCategoryError(err.message);
        }
      }
    }

    void loadCategories();

    return () => {
      controller.abort();
    };
  }, []);
  function handleSearch(value: string) {
    setSearch(value);
    setPage(1);
    setMessage("");
  }

  function handleStatus(value: string) {
    setStatus(value);
    setPage(1);
    setMessage("");
  }

  function startCreating() {
    setEditingProduct(null);
    setIsCreating(true);

    setForm({
      ...emptyForm,
      category: categories.find((category) => category.isActive)?.slug ?? "",
      deliveryRegions: [...REGION_NAMES],
      deliveryDistricts: createDefaultDeliveryDistricts(REGION_NAMES),
    });

    setSelectedFiles([]);
    setUploadProgress("");
    setError("");
    setMessage("");
  }

  function startEditing(product: Product) {
    if (!product._id) {
      setError(
        "Unable to edit this product because its database ID is missing."
      );
      return;
    }

    const selectedRegions =
      Array.isArray(product.deliveryRegions) &&
      product.deliveryRegions.length > 0
        ? [...product.deliveryRegions]
        : [...REGION_NAMES];

    setIsCreating(false);
    setEditingProduct(product._id);

    setForm({
      name: product.name ?? "",
      description: product.description ?? "",
      category: product.category ?? "electronics",
      price: String(product.price ?? ""),
      oldPrice:
        product.oldPrice !== undefined && product.oldPrice !== null
          ? String(product.oldPrice)
          : "",
      stock: String(product.stock ?? ""),
      status: product.status ?? "active",
      deliveryRegions: selectedRegions,
      deliveryDistricts: convertDeliveryDistricts(
        selectedRegions,
        product.deliveryDistricts
      ),
      featured: product.featured ?? false,
      trending: product.trending ?? false,
      topSelling: product.topSelling ?? false,
    });

    setSelectedFiles([]);
    setUploadProgress("");
    setError("");
    setMessage(`Editing product: ${product.name}`);

    console.log("Product editor opened:", {
      mongoId: product._id,
      productId: product.id,
      name: product.name,
    });

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }

  function cancelEditing() {
    setEditingProduct(null);
    setIsCreating(false);

    setForm({
      ...emptyForm,
      deliveryRegions: [...REGION_NAMES],
      deliveryDistricts: createDefaultDeliveryDistricts(REGION_NAMES),
    });

    setSelectedFiles([]);
    setUploadProgress("");
    setError("");
    setMessage("");
  }

  function updateField<K extends keyof ProductForm>(
    field: K,
    value: ProductForm[K]
  ) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  function handleImageSelection(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);

    if (files.length === 0) {
      return;
    }

    const invalidType = files.find(
      (file) => !ALLOWED_IMAGE_TYPES.includes(file.type)
    );

    if (invalidType) {
      setError(
        `${invalidType.name}: Only JPEG, PNG and WebP images are allowed.`
      );
      setSelectedFiles([]);
      event.target.value = "";
      return;
    }

    const oversizedFile = files.find(
      (file) => file.size === 0 || file.size > MAX_FILE_SIZE
    );

    if (oversizedFile) {
      setError(
        `${oversizedFile.name}: Each image must be larger than 0 and no more than 5 MB.`
      );
      setSelectedFiles([]);
      event.target.value = "";
      return;
    }

    setError("");
    setMessage("");
    setSelectedFiles(files);
  }

  async function uploadImages() {
    if (editingProduct === null || selectedFiles.length === 0) {
      setError("Select at least one image to upload.");
      return;
    }

    setUploadingImages(true);
    setError("");
    setMessage("");

    let successfulUploads = 0;
    const failures: string[] = [];

    try {
      for (let index = 0; index < selectedFiles.length; index += 1) {
        const file = selectedFiles[index];

        setUploadProgress(
          `Uploading image ${index + 1} of ${selectedFiles.length}: ${file.name}`
        );

        try {
          const formData = new FormData();

          // The image API receives the product's MongoDB ID.
          formData.append("productId", editingProduct);
          formData.append("file", file);
          formData.append(
            "alt",
            currentEditingProduct?.name || form.name.trim()
          );

          const response = await fetch("/api/admin/products/images", {
            method: "POST",
            credentials: "same-origin",
            body: formData,
          });

          const data = await response.json();

          if (!response.ok || !data.success) {
            throw new Error(data.message || "Image upload failed.");
          }

          successfulUploads += 1;
        } catch (err) {
          failures.push(
            `${file.name}: ${
              err instanceof Error ? err.message : "Upload failed."
            }`
          );
        }
      }

      await loadProducts();

      if (successfulUploads > 0) {
        setMessage(
          `${successfulUploads} image(s) uploaded successfully to Cloudinary.`
        );
      }

      if (failures.length > 0) {
        setError(
          `${failures.length} image(s) could not be uploaded: ${failures.join(" | ")}`
        );
      }

      setSelectedFiles([]);

      if (imageInputRef.current) {
        imageInputRef.current.value = "";
      }
    } catch {
      setError("Unable to finish the image upload process.");
    } finally {
      setUploadingImages(false);
      setUploadProgress("");
    }
  }

  async function manageProductImage(
    imageId: string,
    action: "left" | "right" | "remove"
  ) {
    if (!editingProduct || managingImageId !== null) {
      return;
    }

    if (
      action === "remove" &&
      !window.confirm(
        "Remove this image from the product? The stored image file will be preserved."
      )
    ) {
      return;
    }

    setManagingImageId(imageId);
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/admin/products/images/manage", {
        method: action === "remove" ? "DELETE" : "PATCH",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          productId: editingProduct,
          imageId,
          ...(action === "remove" ? {} : { action }),
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Image management failed.");
      }

      await loadProducts();
      setMessage(data.message || "Product images updated successfully.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to update this product image."
      );
    } finally {
      setManagingImageId(null);
    }
  }
  async function saveProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const price = Number(form.price);
    const stock = Number(form.stock);

    const oldPrice =
      form.oldPrice.trim() === "" ? null : Number(form.oldPrice);

    if (!form.name.trim()) {
      setError("Product name is required.");
      return;
    }

    if (form.name.trim().length > 200) {
      setError("Product name cannot exceed 200 characters.");
      return;
    }

    if (form.description.length > 5000) {
      setError("Description cannot exceed 5,000 characters.");
      return;
    }

    if (!Number.isFinite(price) || price < 0) {
      setError("Enter a valid product price.");
      return;
    }

    if (!Number.isInteger(stock) || stock < 0) {
      setError("Stock must be a whole number and cannot be negative.");
      return;
    }

    if (
      oldPrice !== null &&
      (!Number.isFinite(oldPrice) || oldPrice <= price)
    ) {
      setError("Old price must be greater than the current selling price.");
      return;
    }

    if (
      form.deliveryRegions.length === 0 ||
      form.deliveryRegions.some(
        (region) => !REGION_NAMES.includes(region)
      ) ||
      new Set(form.deliveryRegions).size !== form.deliveryRegions.length
    ) {
      setError("Select at least one valid delivery region.");
      return;
    }

    for (const region of form.deliveryRegions) {
      const validDistricts = getDistrictsForRegion(region);
      const selectedDistricts =
        form.deliveryDistricts[region] ?? [];

      if (
        validDistricts.length === 0 ||
        selectedDistricts.length === 0 ||
        selectedDistricts.some(
          (district) => !validDistricts.includes(district)
        ) ||
        new Set(selectedDistricts).size !== selectedDistricts.length
      ) {
        setError(
          `Select at least one valid delivery district for ${region}.`
        );
        return;
      }
    }

    if (!isCreating && editingProduct === null) {
      setError("Select a product to edit before saving.");
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");

    const creating = isCreating;
    const productId = editingProduct;

    const deliveryDistricts: DeliveryDistrict[] =
      form.deliveryRegions.map((region) => ({
        region,
        districts: form.deliveryDistricts[region] ?? [],
      }));

    try {
      const response = await fetch(
        creating
          ? "/api/admin/products/create"
          : "/api/admin/products/update",
        {
          method: creating ? "POST" : "PATCH",
          credentials: "same-origin",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(
            creating
              ? {
                  name: form.name.trim(),
                  description: form.description.trim(),
                  category: form.category,
                  price,
                  oldPrice,
                  stock,
                  status: form.status,
                  deliveryRegions: form.deliveryRegions,
                  deliveryDistricts,
                  featured: form.featured,
                  trending: form.trending,
                  topSelling: form.topSelling,
                }
              : {
                  productId,
                  name: form.name.trim(),
                  description: form.description.trim(),
                  category: form.category,
                  price,
                  oldPrice,
                  stock,
                  status: form.status,
                  deliveryRegions: form.deliveryRegions,
                  deliveryDistricts,
                  featured: form.featured,
                  trending: form.trending,
                  topSelling: form.topSelling,
                }
          ),
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message ||
            (creating
              ? "Unable to create product."
              : "Unable to update product.")
        );
      }

      setMessage(
        creating
          ? `Product #${data.product.id} created successfully.`
          : `Product #${data.product?.id ?? productId} updated successfully.`
      );

      setEditingProduct(null);
      setIsCreating(false);

      setForm({
        ...emptyForm,
        deliveryRegions: [...REGION_NAMES],
        deliveryDistricts: createDefaultDeliveryDistricts(REGION_NAMES),
      });

      setSelectedFiles([]);

      if (creating) {
        setPage(1);
        setStatus("all");
        setSearch("");
      } else {
        await loadProducts();
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while saving the product."
      );
    } finally {
      setSaving(false);
    }
  }

  async function archiveProduct(product: Product) {
    const confirmed = window.confirm(
      `Archive "${product.name}"? This removes it from the storefront and search immediately. You can restore it later by editing the product and changing its status back to Active.`
    );

    if (!confirmed) {
      return;
    }

    setArchivingId(product._id);
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/admin/products/update", {
        method: "PATCH",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          productId: product._id,
          status: "archived",
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to archive product.");
      }

      setMessage(
        `"${product.name}" was archived and removed from the storefront.`
      );

      if (editingProduct === product._id) {
        cancelEditing();
      }

      await loadProducts();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while archiving the product."
      );
    } finally {
      setArchivingId(null);
    }
  }

  const activeCount = products.filter(
    (product) => product.status === "active"
  ).length;

  const inactiveCount = products.filter(
    (product) => product.status === "inactive"
  ).length;

  const archivedCount = products.filter(
    (product) => product.status === "archived"
  ).length;

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Product Management
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Add, view, search, edit and manage products in your store.
          </p>
        </div>

        <button
          type="button"
          onClick={startCreating}
          className="rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700"
        >
          + Add New Product
        </button>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <div className="rounded-xl border bg-white p-4">
          <p className="text-sm text-gray-500">Total products</p>
          <p className="mt-2 text-2xl font-bold">
            {pagination?.total ?? 0}
          </p>
        </div>

        <div className="rounded-xl border bg-white p-4">
          <p className="text-sm text-gray-500">Active on this page</p>
          <p className="mt-2 text-2xl font-bold text-green-600">
            {activeCount}
          </p>
        </div>

        <div className="rounded-xl border bg-white p-4">
          <p className="text-sm text-gray-500">Inactive on this page</p>
          <p className="mt-2 text-2xl font-bold text-yellow-600">
            {inactiveCount}
          </p>
        </div>

        <div className="rounded-xl border bg-white p-4">
          <p className="text-sm text-gray-500">Archived on this page</p>
          <p className="mt-2 text-2xl font-bold text-gray-600">
            {archivedCount}
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <input
          type="search"
          value={search}
          onChange={(event) => handleSearch(event.target.value)}
          placeholder="Search products by name or category..."
          className="min-w-0 flex-1 rounded-lg border border-gray-300 px-4 py-3 text-sm outline-none focus:border-blue-500"
        />

        <select
          value={status}
          onChange={(event) => handleStatus(event.target.value)}
          className="w-full rounded-lg border border-gray-300 px-4 py-3 text-sm outline-none focus:border-blue-500 sm:w-auto"
        >
          <option value="all">All products</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="archived">Archived</option>
        </select>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {message && (
        <div className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700">
          {message}
        </div>
      )}

      {(isCreating || editingProduct !== null) && (
        <form
          onSubmit={saveProduct}
          className="space-y-5 rounded-xl border border-blue-200 bg-white p-5 shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-gray-900">
                {isCreating
                  ? "Add New Product"
                  : `Edit Product #${currentEditingProduct?.id ?? editingProduct}`}
              </h2>

              <p className="text-sm text-gray-500">
                {isCreating
                  ? "Enter the details of the new product."
                  : "Update the product information below."}
              </p>
            </div>

            <button
              type="button"
              onClick={cancelEditing}
              disabled={saving || uploadingImages}
              className="rounded-lg border px-3 py-2 text-sm hover:bg-gray-50 disabled:opacity-60"
            >
              Cancel
            </button>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="md:col-span-2">
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Product name
              </label>

              <input
                required
                maxLength={200}
                value={form.name}
                onChange={(event) =>
                  updateField("name", event.target.value)
                }
                placeholder="Enter product name"
                className="w-full rounded-lg border px-3 py-2.5 text-sm outline-none focus:border-blue-500"
              />
            </div>

            <div className="md:col-span-2">
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Description
              </label>

              <textarea
                rows={4}
                maxLength={5000}
                value={form.description}
                onChange={(event) =>
                  updateField("description", event.target.value)
                }
                placeholder="Enter a product description..."
                className="w-full rounded-lg border px-3 py-2.5 text-sm outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Category
              </label>

              <select
                value={form.category}
                onChange={(event) =>
                  updateField("category", event.target.value)
                }
                className="w-full rounded-lg border px-3 py-2.5 text-sm outline-none focus:border-blue-500"
              >
                {categories
                  .filter(
                    (category) =>
                      category.isActive || category.slug === form.category
                  )
                  .map((category) => (
                    <option key={category.slug} value={category.slug}>
                      {category.name}
                      {!category.isActive
                        ? " (Inactive — existing product)"
                        : ""}
                    </option>
                  ))}
              </select>
              {categoryError && (
                <p className="mt-1 text-sm text-red-600">
                  {categoryError}
                </p>
              )}
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Product status
              </label>

              <select
                value={form.status}
                onChange={(event) =>
                  updateField(
                    "status",
                    event.target.value as ProductForm["status"]
                  )
                }
                className="w-full rounded-lg border px-3 py-2.5 text-sm outline-none focus:border-blue-500"
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="archived">Archived</option>
              </select>
            </div>

            <div className="md:col-span-2 flex flex-wrap gap-5 rounded-lg border bg-gray-50 p-3">
              <label className="flex items-center gap-2 text-sm font-medium text-gray-700">
                <input
                  type="checkbox"
                  checked={form.featured}
                  onChange={(event) =>
                    updateField("featured", event.target.checked)
                  }
                  className="h-4 w-4 accent-blue-600"
                />
                Show in Featured Picks
              </label>

              <label className="flex items-center gap-2 text-sm font-medium text-gray-700">
                <input
                  type="checkbox"
                  checked={form.trending}
                  onChange={(event) =>
                    updateField("trending", event.target.checked)
                  }
                  className="h-4 w-4 accent-blue-600"
                />
                Show in Trending Fashion
              </label>

              <label className="flex items-center gap-2 text-sm font-medium text-gray-700">
                <input
                  type="checkbox"
                  checked={form.topSelling}
                  onChange={(event) =>
                    updateField("topSelling", event.target.checked)
                  }
                  className="h-4 w-4 accent-blue-600"
                />
                Show in Top Selling Items
              </label>
            </div>

            <div className="md:col-span-2 rounded-xl border border-blue-200 bg-blue-50/40 p-4">
              <div className="mb-3">
                <h3 className="font-semibold text-gray-900">
                  Product Delivery Regions & Districts
                </h3>

                <p className="mt-1 text-sm text-gray-600">
                  Select the regions where this product can be delivered.
                  Then choose the specific districts available in each
                  region. This is useful when a product cannot be transported
                  to distant locations.
                </p>
              </div>

              <div className="mb-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    updateField("deliveryRegions", [...REGION_NAMES]);
                    updateField(
                      "deliveryDistricts",
                      createDefaultDeliveryDistricts(REGION_NAMES)
                    );
                  }}
                  className="rounded-md border bg-white px-3 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-50"
                >
                  Select all regions and districts
                </button>

                <button
                  type="button"
                  onClick={() => {
                    updateField("deliveryRegions", []);
                    updateField("deliveryDistricts", {});
                  }}
                  className="rounded-md border bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
                >
                  Clear all
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                {REGION_NAMES.map((region) => (
                  <label
                    key={region}
                    className="flex cursor-pointer items-center gap-2 rounded-lg border bg-white p-2 text-sm text-gray-700 hover:border-blue-400"
                  >
                    <input
                      type="checkbox"
                      checked={form.deliveryRegions.includes(region)}
                      onChange={(event) => {
                        const selected = event.target.checked;

                        const nextRegions = selected
                          ? [...form.deliveryRegions, region]
                          : form.deliveryRegions.filter(
                              (item) => item !== region
                            );

                        const nextDistricts = {
                          ...form.deliveryDistricts,
                        };

                        if (selected) {
                          nextDistricts[region] =
                            getDistrictsForRegion(region);
                        } else {
                          delete nextDistricts[region];
                        }

                        updateField("deliveryRegions", nextRegions);
                        updateField("deliveryDistricts", nextDistricts);
                      }}
                      className="h-4 w-4 accent-blue-600"
                    />

                    {region}
                  </label>
                ))}
              </div>

              <p className="mt-3 text-sm font-medium text-blue-700">
                {form.deliveryRegions.length} of {REGION_NAMES.length} regions
                selected
              </p>

              {form.deliveryRegions.length > 0 && (
                <div className="mt-5 space-y-4">
                  <h4 className="font-semibold text-gray-900">
                    Choose delivery districts
                  </h4>

                  {form.deliveryRegions.map((region) => {
                    const districts = getDistrictsForRegion(region);

                    const selectedDistricts =
                      form.deliveryDistricts[region] ?? [];

                    const allSelected =
                      districts.length > 0 &&
                      districts.every((district) =>
                        selectedDistricts.includes(district)
                      );

                    return (
                      <div
                        key={region}
                        className="rounded-lg border border-gray-200 bg-white p-3"
                      >
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h5 className="font-semibold text-gray-900">
                              {region}
                            </h5>

                            <p className="text-xs text-gray-500">
                              {selectedDistricts.length} of {districts.length}{" "}
                              districts selected
                            </p>
                          </div>

                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                updateField("deliveryDistricts", {
                                  ...form.deliveryDistricts,
                                  [region]: [...districts],
                                })
                              }
                              className="rounded border px-2 py-1 text-xs text-blue-700 hover:bg-blue-50"
                            >
                              Select all
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                updateField("deliveryDistricts", {
                                  ...form.deliveryDistricts,
                                  [region]: [],
                                })
                              }
                              className="rounded border px-2 py-1 text-xs text-red-700 hover:bg-red-50"
                            >
                              Clear
                            </button>
                          </div>
                        </div>

                        <label className="mb-3 flex cursor-pointer items-center gap-2 border-b pb-3 text-sm font-medium text-gray-700">
                          <input
                            type="checkbox"
                            checked={allSelected}
                            onChange={(event) =>
                              updateField("deliveryDistricts", {
                                ...form.deliveryDistricts,
                                [region]: event.target.checked
                                  ? [...districts]
                                  : [],
                              })
                            }
                            className="h-4 w-4 accent-blue-600"
                          />

                          Select every district in {region}
                        </label>

                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                          {districts.map((district) => (
                            <label
                              key={district}
                              className="flex cursor-pointer items-center gap-2 rounded-md p-1.5 text-sm text-gray-700 hover:bg-blue-50"
                            >
                              <input
                                type="checkbox"
                                checked={selectedDistricts.includes(district)}
                                onChange={(event) => {
                                  const nextDistricts = event.target.checked
                                    ? [...selectedDistricts, district]
                                    : selectedDistricts.filter(
                                        (item) => item !== district
                                      );

                                  updateField("deliveryDistricts", {
                                    ...form.deliveryDistricts,
                                    [region]: nextDistricts,
                                  });
                                }}
                                className="h-4 w-4 accent-blue-600"
                              />

                              {district}
                            </label>
                          ))}
                        </div>

                        {districts.length === 0 && (
                          <p className="mt-2 text-xs font-medium text-red-600">
                            No districts are configured for this region.
                            Check lib/data/ghana-districts.ts.
                          </p>
                        )}

                        {selectedDistricts.length === 0 && (
                          <p className="mt-2 text-xs font-medium text-red-600">
                            Select at least one district for this region.
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Selling price (GH₵)
              </label>

              <input
                required
                type="number"
                min="0"
                step="0.01"
                value={form.price}
                onChange={(event) =>
                  updateField("price", event.target.value)
                }
                placeholder="0.00"
                className="w-full rounded-lg border px-3 py-2.5 text-sm outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Old price (GH₵)
              </label>

              <input
                type="number"
                min="0"
                step="0.01"
                value={form.oldPrice}
                onChange={(event) =>
                  updateField("oldPrice", event.target.value)
                }
                placeholder="Optional"
                className="w-full rounded-lg border px-3 py-2.5 text-sm outline-none focus:border-blue-500"
              />

              <p className="mt-1 text-xs text-gray-500">
                Leave blank if the product has no previous price.
              </p>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Available stock
              </label>

              <input
                required
                type="number"
                min="0"
                step="1"
                value={form.stock}
                onChange={(event) =>
                  updateField("stock", event.target.value)
                }
                placeholder="Enter quantity"
                className="w-full rounded-lg border px-3 py-2.5 text-sm outline-none focus:border-blue-500"
              />
            </div>
          </div>

          {editingProduct !== null && (
            <div className="space-y-4 rounded-xl border border-gray-200 bg-gray-50 p-4">
              <div>
                <h3 className="font-semibold text-gray-900">
                  Product Images
                </h3>

                <p className="mt-1 text-sm text-gray-500">
                  Upload JPEG, PNG or WebP images. Maximum size: 5 MB per
                  image.
                </p>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700">
                  Choose product photos
                </label>

                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  disabled={uploadingImages}
                  onChange={handleImageSelection}
                  className="block w-full rounded-lg border border-gray-300 bg-white p-2 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:text-sm file:font-medium file:text-blue-700 hover:file:bg-blue-100"
                />
              </div>

              {selectedFiles.length > 0 && (
                <div className="space-y-2">
                  <p className="text-sm font-medium text-gray-700">
                    Selected image previews
                  </p>

                  <div className="flex flex-wrap gap-3">
                    {selectedFiles.map((file) => (
                      <div
                        key={`${file.name}-${file.lastModified}`}
                        className="w-28 rounded-lg border bg-white p-2"
                      >
                        <LocalImagePreview file={file} />

                        <p className="mt-1 truncate text-xs text-gray-600">
                          {file.name}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {selectedFiles.length > 0 && (
                <button
                  type="button"
                  onClick={uploadImages}
                  disabled={uploadingImages || saving}
                  className="w-full rounded-lg bg-green-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
                >
                  {uploadingImages
                    ? "Uploading..."
                    : `Upload ${selectedFiles.length} Image(s)`}
                </button>
              )}

              {uploadProgress && (
                <p className="text-sm font-medium text-blue-700">
                  {uploadProgress}
                </p>
              )}

              <div className="space-y-2">
                <p className="text-sm font-medium text-gray-700">
                  Images saved for this product (
                  {currentEditingProduct?.images?.length ?? 0})
                </p>

                {(currentEditingProduct?.images?.length ?? 0) > 0 ? (
                  <div className="flex flex-wrap gap-3">
                    {currentEditingProduct?.images?.map((image, index) => (
                      <div
                        key={image._id}
                        className="w-28 rounded-lg border bg-white p-2"
                      >
                        <div className="relative h-20 w-full overflow-hidden rounded">
                          <SafeImage
                            src={image.url}
                            alt={image.alt || form.name}
                            sizes="112px"
                            fallback={
                              <div className="absolute inset-0 flex items-center justify-center bg-gray-100 text-xs text-gray-400">
                                No image
                              </div>
                            }
                          />
                        </div>

                        <div className="mt-2 flex items-center justify-between gap-1">
                          <p className="text-xs text-green-700">
                            {index === 0 ? "Primary image" : "Uploaded"}
                          </p>
                          {managingImageId === image._id && (
                            <span className="text-xs text-blue-600">Working...</span>
                          )}
                        </div>

                        <div className="mt-2 flex flex-wrap gap-1">
                          <button
                            type="button"
                            onClick={() => manageProductImage(image._id, "left")}
                            disabled={
                              index === 0 ||
                              managingImageId !== null ||
                              uploadingImages ||
                              saving
                            }
                            aria-label="Move image left"
                            title="Move image left"
                            className="rounded border px-2 py-1 text-xs hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            {"←"}
                          </button>

                          <button
                            type="button"
                            onClick={() => manageProductImage(image._id, "right")}
                            disabled={
                              index === (currentEditingProduct?.images?.length ?? 0) - 1 ||
                              managingImageId !== null ||
                              uploadingImages ||
                              saving
                            }
                            aria-label="Move image right"
                            title="Move image right"
                            className="rounded border px-2 py-1 text-xs hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            {"→"}
                          </button>

                          <button
                            type="button"
                            onClick={() => manageProductImage(image._id, "remove")}
                            disabled={
                              managingImageId !== null ||
                              uploadingImages ||
                              saving
                            }
                            className="rounded border border-red-200 px-2 py-1 text-xs text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-gray-500">
                    No images uploaded for this product yet.
                  </p>
                )}
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={saving || uploadingImages}
              className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving
                ? "Saving..."
                : isCreating
                  ? "Create Product"
                  : "Save Changes"}
            </button>

            <button
              type="button"
              onClick={cancelEditing}
              disabled={saving || uploadingImages}
              className="rounded-lg border px-5 py-2.5 text-sm font-medium hover:bg-gray-50 disabled:opacity-60"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="overflow-hidden rounded-xl border bg-white">
        {loading ? (
          <div className="p-10 text-center text-sm text-gray-500">
            Loading products...
          </div>
        ) : products.length === 0 ? (
          <div className="p-10 text-center text-sm text-gray-500">
            No products found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-left text-sm">
              <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Price</th>
                  <th className="px-4 py-3">Stock</th>
                  <th className="px-4 py-3">Images</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Action</th>
                </tr>
              </thead>

              <tbody className="divide-y">
                {products.map((product) => {
                  const firstImage = product.images?.[0];

                  return (
                    <tr key={product._id} className="hover:bg-gray-50">
                      <td className="px-4 py-4">
                        <div className="flex items-center gap-3">
                          {firstImage ? (
                            <div className="relative h-[52px] w-[52px] shrink-0 overflow-hidden rounded-lg border">
                              <SafeImage
                                src={firstImage.url}
                                alt={firstImage.alt || product.name}
                                sizes="52px"
                                fallback={
                                  <div className="absolute inset-0 flex items-center justify-center bg-gray-100 text-[10px] text-gray-400">
                                    No photo
                                  </div>
                                }
                              />
                            </div>
                          ) : (
                            <div className="flex h-[52px] w-[52px] items-center justify-center rounded-lg border bg-gray-100 text-xs text-gray-400">
                              No photo
                            </div>
                          )}

                          <div>
                            <div className="font-medium text-gray-900">
                              {product.name}
                            </div>

                            <div className="mt-1 text-xs text-gray-500">
                              Product ID: {product.id}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-4 text-gray-600">
                        {product.category}
                      </td>

                      <td className="px-4 py-4">
                        <div className="font-medium">
                          GH₵ {product.price.toLocaleString()}
                        </div>

                        {product.oldPrice !== undefined && (
                          <div className="text-xs text-gray-400 line-through">
                            GH₵ {product.oldPrice.toLocaleString()}
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-4">
                        <span
                          className={
                            product.stock <= 3
                              ? "font-semibold text-red-600"
                              : "text-gray-700"
                          }
                        >
                          {product.stock}
                        </span>
                      </td>

                      <td className="px-4 py-4 text-gray-600">
                        {product.images?.length ?? 0}
                      </td>

                      <td className="px-4 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${
                            product.status === "active"
                              ? "bg-green-100 text-green-700"
                              : product.status === "inactive"
                                ? "bg-yellow-100 text-yellow-700"
                                : "bg-gray-100 text-gray-600"
                          }`}
                        >
                          {product.status}
                        </span>
                      </td>

                      <td className="px-4 py-4">
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => startEditing(product)}
                            className="rounded-lg border border-blue-200 px-3 py-1.5 text-sm font-medium text-blue-700 hover:bg-blue-50"
                          >
                            Edit
                          </button>

                          {product.status === "archived" ? (
                            <span className="inline-flex items-center rounded-lg border border-gray-200 px-3 py-1.5 text-sm font-medium text-gray-400">
                              Archived
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => archiveProduct(product)}
                              disabled={archivingId === product._id}
                              className="rounded-lg border border-red-200 px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
                            >
                              {archivingId === product._id
                                ? "Archiving..."
                                : "Archive"}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {pagination && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-gray-500">
            Showing page {pagination.page} of {pagination.totalPages} (
            {pagination.total} products)
          </p>

          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => setPage((current) => current - 1)}
              className="rounded-lg border px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-40"
            >
              Previous
            </button>

            <button
              type="button"
              disabled={page >= pagination.totalPages || loading}
              onClick={() => setPage((current) => current + 1)}
              className="rounded-lg border px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
