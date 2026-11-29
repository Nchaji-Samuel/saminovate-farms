
"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type ChangeEvent } from "react";

type HomepageImage = {
  key: string;
  imageUrl: string;
  publicId: string;
  alt: string;
};

type ImageSlot = {
  key: string;
  title: string;
  description: string;
};

const PROMO_SLOTS: ImageSlot[] = [
  { key: "flash-deals", title: "Flash Deals", description: "Today only" },
  { key: "farm-fresh", title: "Farm Fresh", description: "Straight from farms" },
  { key: "delivery-info", title: "Delivery Info", description: "How we deliver" },
  { key: "call-to-order", title: "Call to Order", description: "Contact information" },
  { key: "returns", title: "Returns", description: "Returns information" },
  { key: "gift-ideas", title: "Gift Ideas", description: "Gift promotions" },
];

const HERO_SLOTS: ImageSlot[] = [
  { key: "hero-1", title: "Hero Banner 1", description: "First homepage carousel banner" },
  { key: "hero-2", title: "Hero Banner 2", description: "Second homepage carousel banner" },
  { key: "hero-3", title: "Hero Banner 3", description: "Third homepage carousel banner" },
  { key: "hero-4", title: "Hero Banner 4", description: "Fourth homepage carousel banner" },
];

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

export default function AdminHomepage() {
  const [promoTiles, setPromoTiles] = useState<HomepageImage[]>([]);
  const [heroSlides, setHeroSlides] = useState<HomepageImage[]>([]);
  const [selectedFiles, setSelectedFiles] = useState<Record<string, File>>({});
  const [previewUrls, setPreviewUrls] = useState<Record<string, string>>({});
  const previewUrlsRef = useRef<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadSettings() {
      try {
        const response = await fetch("/api/admin/homepage", {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(data.message || "Unable to load homepage settings.");
        }

        setPromoTiles(data.settings.promoTiles ?? []);
        setHeroSlides(data.settings.heroSlides ?? []);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load homepage settings."
        );
      } finally {
        setLoading(false);
      }
    }

    void loadSettings();
  }, []);

  // Capture the current preview URLs for reliable cleanup on unmount.
  useEffect(() => {
    const urls = previewUrlsRef.current;

    return () => {
      Object.values(urls).forEach((url) => {
        URL.revokeObjectURL(url);
      });
    };
  }, []);

  function getImage(
    key: string,
    images: HomepageImage[]
  ): HomepageImage | undefined {
    return images.find((image) => image.key === key);
  }

  function updateAlt(
    key: string,
    value: string,
    type: "promo" | "hero"
  ) {
    if (type === "promo") {
      setPromoTiles((previous) =>
        previous.map((image) =>
          image.key === key ? { ...image, alt: value } : image
        )
      );
    } else {
      setHeroSlides((previous) =>
        previous.map((image) =>
          image.key === key ? { ...image, alt: value } : image
        )
      );
    }
  }

  function handleFileChange(
    key: string,
    event: ChangeEvent<HTMLInputElement>
  ) {
    setMessage("");
    setError("");

    const file = event.target.files?.[0];

    if (!file) return;

    if (!ALLOWED_TYPES.includes(file.type)) {
      setError("Only JPEG, PNG and WebP images are allowed.");
      event.target.value = "";
      return;
    }

    if (file.size === 0 || file.size > MAX_FILE_SIZE) {
      setError("Each image must be larger than 0 and no more than 5 MB.");
      event.target.value = "";
      return;
    }

    const previousUrl = previewUrlsRef.current[key];

    if (previousUrl) {
      URL.revokeObjectURL(previousUrl);
    }

    const newUrl = URL.createObjectURL(file);
    previewUrlsRef.current[key] = newUrl;

    setSelectedFiles((previous) => ({
      ...previous,
      [key]: file,
    }));

    setPreviewUrls((previous) => ({
      ...previous,
      [key]: newUrl,
    }));
  }

  async function uploadImage(
    slot: ImageSlot,
    type: "promo" | "hero"
  ) {
    const file = selectedFiles[slot.key];

    if (!file) {
      setError(`Please select an image for ${slot.title}.`);
      return;
    }

    setUploading(slot.key);
    setError("");
    setMessage("");

    try {
      const currentImages = type === "promo" ? promoTiles : heroSlides;
      const currentImage = getImage(slot.key, currentImages);

      const formData = new FormData();
      formData.append("key", slot.key);
      formData.append("file", file);
      formData.append("alt", currentImage?.alt ?? "");

      const response = await fetch("/api/admin/homepage/images", {
        method: "POST",
        credentials: "same-origin",
        body: formData,
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Image upload failed.");
      }

      const uploadedImage: HomepageImage = data.image;

      if (type === "promo") {
        setPromoTiles((previous) => [
          ...previous.filter((image) => image.key !== slot.key),
          uploadedImage,
        ]);
      } else {
        setHeroSlides((previous) => [
          ...previous.filter((image) => image.key !== slot.key),
          uploadedImage,
        ]);
      }

      const oldPreviewUrl = previewUrlsRef.current[slot.key];

      if (oldPreviewUrl) {
        URL.revokeObjectURL(oldPreviewUrl);
        delete previewUrlsRef.current[slot.key];
      }

      setPreviewUrls((previous) => {
        const updated = { ...previous };
        delete updated[slot.key];
        return updated;
      });

      setSelectedFiles((previous) => {
        const updated = { ...previous };
        delete updated[slot.key];
        return updated;
      });

      setMessage(
        `${slot.title} uploaded. Click Save Changes to store your settings.`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to upload image."
      );
    } finally {
      setUploading(null);
    }
  }

  async function saveSettings() {
    setSaving(true);
    setError("");
    setMessage("");

    try {
      const promoOrder = PROMO_SLOTS.map((slot) => slot.key);
      const heroOrder = HERO_SLOTS.map((slot) => slot.key);

      const sortedPromoTiles = promoTiles
        .filter((image) => image.imageUrl && image.publicId)
        .sort(
          (a, b) => promoOrder.indexOf(a.key) - promoOrder.indexOf(b.key)
        );

      const sortedHeroSlides = heroSlides
        .filter((image) => image.imageUrl && image.publicId)
        .sort(
          (a, b) => heroOrder.indexOf(a.key) - heroOrder.indexOf(b.key)
        );

      const response = await fetch("/api/admin/homepage", {
        method: "PUT",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          promoTiles: sortedPromoTiles,
          heroSlides: sortedHeroSlides,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to save settings.");
      }

      setPromoTiles(data.settings.promoTiles ?? []);
      setHeroSlides(data.settings.heroSlides ?? []);
      setMessage("Homepage image settings saved successfully.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save homepage settings."
      );
    } finally {
      setSaving(false);
    }
  }

  function renderImageSlot(
    slot: ImageSlot,
    type: "promo" | "hero"
  ) {
    const images = type === "promo" ? promoTiles : heroSlides;
    const image = getImage(slot.key, images);
    const file = selectedFiles[slot.key];
    const previewUrl = previewUrls[slot.key];

    return (
      <div
        key={slot.key}
        className="min-w-0 space-y-3 rounded-xl border border-gray-200 bg-white p-4 shadow-sm"
      >
        <div>
          <h3 className="font-semibold text-gray-900">{slot.title}</h3>
          <p className="text-sm text-gray-500">{slot.description}</p>
        </div>

        <div className="overflow-hidden rounded-lg bg-gray-100">
          {file && previewUrl ? (
            <Image
              src={previewUrl}
              alt="Selected image preview"
              width={640}
              height={160}
              unoptimized
              className="h-40 w-full object-cover"
            />
          ) : image?.imageUrl ? (
            <Image
              src={image.imageUrl}
              alt={image.alt || slot.title}
              width={640}
              height={160}
              unoptimized
              className="h-40 w-full object-cover"
            />
          ) : (
            <div className="flex h-40 items-center justify-center text-sm text-gray-500">
              No image uploaded
            </div>
          )}
        </div>

        <label className="block text-sm font-medium text-gray-700">
          Image description
          <input
            type="text"
            value={image?.alt ?? ""}
            maxLength={200}
            onChange={(event) =>
              updateAlt(slot.key, event.target.value, type)
            }
            placeholder="Describe this image"
            className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2"
          />
        </label>

        <label className="block text-sm font-medium text-gray-700">
          Choose image
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(event) => handleFileChange(slot.key, event)}
            className="mt-1 block w-full text-sm"
          />
        </label>

        <button
          type="button"
          onClick={() => void uploadImage(slot, type)}
          disabled={!file || uploading !== null}
          className="w-full rounded-lg bg-orange-600 px-4 py-2 font-semibold text-white hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {uploading === slot.key ? "Uploading..." : "Upload image"}
        </button>

        {image?.imageUrl && !file && (
          <p className="text-xs text-green-700">
            An image is currently saved for this slot.
          </p>
        )}
      </div>
    );
  }

  if (loading) {
    return (
      <div className="py-12 text-center text-gray-600">
        Loading homepage image settings...
      </div>
    );
  }

  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">
          Homepage Image Management
        </h1>
        <p className="mt-2 text-sm text-gray-600">
          Upload and manage the images displayed in your homepage
          promotional tiles and hero carousel.
        </p>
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

      <section className="space-y-4">
        <div>
          <h2 className="text-xl font-bold text-gray-900">
            Promotional Tile Images
          </h2>
          <p className="text-sm text-gray-600">
            Manage the six promotional images displayed on your homepage.
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {PROMO_SLOTS.map((slot) => renderImageSlot(slot, "promo"))}
        </div>
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="text-xl font-bold text-gray-900">
            Hero Carousel Banners
          </h2>
          <p className="text-sm text-gray-600">
            Manage the four large banners displayed in your homepage carousel.
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          {HERO_SLOTS.map((slot) => renderImageSlot(slot, "hero"))}
        </div>
      </section>

      <div className="sticky bottom-0 rounded-xl border border-gray-200 bg-white p-4 shadow-lg">
        <button
          type="button"
          onClick={() => void saveSettings()}
          disabled={saving || uploading !== null}
          className="w-full rounded-lg bg-green-700 px-6 py-3 font-bold text-white hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
        >
          {saving ? "Saving..." : "Save Changes"}
        </button>

        <p className="mt-2 text-xs text-gray-500">
          Upload each image first, then click Save Changes.
        </p>
      </div>
    </div>
  );
}
