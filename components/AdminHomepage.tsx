"use client";

// Import Next.js image handling and React hooks.
import Image from "next/image";
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
} from "react";

// Describe an image stored in the homepage settings.
type HomepageImage = {
  key: string;
  imageUrl: string;
  publicId: string;
  alt: string;
};

// Describe one image-management slot in the admin dashboard.
type ImageSlot = {
  key: string;
  title: string;
  description: string;
};

// Define the promotional image slots.
const PROMO_SLOTS: ImageSlot[] = [
  { key: "flash-deals", title: "Flash Deals", description: "Today only" },
  { key: "farm-fresh", title: "Farm Fresh", description: "Straight from farms" },
  { key: "delivery-info", title: "Delivery Info", description: "How we deliver" },
  { key: "call-to-order", title: "Call to Order", description: "Contact information" },
  { key: "returns", title: "Returns", description: "Returns information" },
  { key: "gift-ideas", title: "Gift Ideas", description: "Gift promotions" },
];

// Define the homepage hero carousel image slots.
const HERO_SLOTS: ImageSlot[] = [
  { key: "hero-1", title: "Hero Banner 1", description: "First homepage carousel banner" },
  { key: "hero-2", title: "Hero Banner 2", description: "Second homepage carousel banner" },
  { key: "hero-3", title: "Hero Banner 3", description: "Third homepage carousel banner" },
  { key: "hero-4", title: "Hero Banner 4", description: "Fourth homepage carousel banner" },
];

// Define all category tile images, including the Data Bundles network images.
const CATEGORY_SLOTS: ImageSlot[] = [
  { key: "phones-tablets", title: "Phones & Tablets", description: "Category tile image" },
  { key: "appliances", title: "Appliances", description: "Category tile image" },
  { key: "health-beauty", title: "Health & Beauty", description: "Category tile image" },
  { key: "tvs-audio", title: "Televisions & Audio", description: "Category tile image" },
  { key: "computing", title: "Computing", description: "Category tile image" },
  { key: "electronics", title: "Electronics", description: "Category tile image" },
  { key: "farm-groceries", title: "Farm & Groceries", description: "Category tile image" },
  { key: "home-office", title: "Home & Office", description: "Category tile image" },
  { key: "fashion", title: "Fashion", description: "Category tile image" },
  { key: "kids-babies", title: "Kids & Babies", description: "Category tile image" },
  { key: "sports-fitness", title: "Sports & Fitness", description: "Category tile image" },
  { key: "auto-mobiles", title: "Auto-Mobiles", description: "Category tile image" },
  { key: "data-airtime", title: "Data & Airtime", description: "Image displayed in the Data & Airtime homepage tile" },

  // Allow administrators to manage the MTN network image.
  {
    key: "data-mtn",
    title: "MTN Data Bundles",
    description: "Network selection image on the Data Bundles page",
  },

  // Allow administrators to manage the Telecel network image.
  {
    key: "data-telecel",
    title: "Telecel Data Bundles",
    description: "Network selection image on the Data Bundles page",
  },

  // Allow administrators to manage the AirtelTigo iShare image.
  {
    key: "data-airteltigo-ishare",
    title: "AirtelTigo iShare",
    description: "Network selection image on the Data Bundles page",
  },

  // Allow administrators to manage the AirtelTigo BigTime image.
  {
    key: "data-airteltigo-bigtime",
    title: "AirtelTigo BigTime",
    description: "Network selection image on the Data Bundles page",
  },
];

 // Show only Data & Airtime and its network images in Homepage Management.
const DIGITAL_CATEGORY_SLOTS: ImageSlot[] = CATEGORY_SLOTS.filter(
  (slot) => slot.key.startsWith("data-")
);

// Restrict uploaded images to 5 MB.
// Restrict uploaded images to 5 MB.
const MAX_FILE_SIZE = 5 * 1024 * 1024;

// Allow only supported image formats.
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

// Render the administrator's homepage image management interface.
export default function AdminHomepage() {
  // Store the homepage image settings.
  const [promoTiles, setPromoTiles] = useState<HomepageImage[]>([]);
  const [heroSlides, setHeroSlides] = useState<HomepageImage[]>([]);
  const [categoryImages, setCategoryImages] = useState<HomepageImage[]>([]);

  // Store files selected for upload and their local previews.
  const [selectedFiles, setSelectedFiles] = useState<Record<string, File>>({});
  const [previewUrls, setPreviewUrls] = useState<Record<string, string>>({});

  // Keep preview URLs available for cleanup.
  const previewUrlsRef = useRef<Record<string, string>>({});

  // Track loading, upload and save states.
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Display feedback messages to the administrator.
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // Load existing homepage image settings.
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

        // Populate the image collections from the database.
        setPromoTiles(data.settings.promoTiles ?? []);
        setHeroSlides(data.settings.heroSlides ?? []);
        setCategoryImages(data.settings.categoryImages ?? []);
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

  // Release temporary image preview URLs when the component unmounts.
  useEffect(() => {
    const urls = previewUrlsRef.current;

    return () => {
      Object.values(urls).forEach((url) => {
        URL.revokeObjectURL(url);
      });
    };
  }, []);

  // Find an image using its unique slot key.
  function getImage(
    key: string,
    images: HomepageImage[]
  ): HomepageImage | undefined {
    return images.find((image) => image.key === key);
  }

  // Update the alternative text for an image.
  function updateAlt(
    key: string,
    value: string,
    type: "promo" | "hero" | "category"
  ) {
    if (type === "promo") {
      setPromoTiles((previous) =>
        previous.map((image) =>
          image.key === key ? { ...image, alt: value } : image
        )
      );
    } else if (type === "hero") {
      setHeroSlides((previous) =>
        previous.map((image) =>
          image.key === key ? { ...image, alt: value } : image
        )
      );
    } else {
      setCategoryImages((previous) =>
        previous.map((image) =>
          image.key === key ? { ...image, alt: value } : image
        )
      );
    }
  }

  // Validate a selected image and create its local preview.
  function handleFileChange(
    key: string,
    event: ChangeEvent<HTMLInputElement>
  ) {
    setMessage("");
    setError("");

    const file = event.target.files?.[0];

    if (!file) return;

    // Reject unsupported image formats.
    if (!ALLOWED_TYPES.includes(file.type)) {
      setError("Only JPEG, PNG and WebP images are allowed.");
      event.target.value = "";
      return;
    }

    // Reject empty images and images larger than 5 MB.
    if (file.size === 0 || file.size > MAX_FILE_SIZE) {
      setError("Each image must be larger than 0 and no more than 5 MB.");
      event.target.value = "";
      return;
    }

    // Release any previous preview for this image slot.
    const previousUrl = previewUrlsRef.current[key];

    if (previousUrl) {
      URL.revokeObjectURL(previousUrl);
    }

    // Create a preview for the newly selected image.
    const newUrl = URL.createObjectURL(file);
    previewUrlsRef.current[key] = newUrl;

    // Store the selected file.
    setSelectedFiles((previous) => ({
      ...previous,
      [key]: file,
    }));

    // Store the preview URL for display.
    setPreviewUrls((previous) => ({
      ...previous,
      [key]: newUrl,
    }));
  }

  // Upload a selected image to the existing Cloudinary endpoint.
  async function uploadImage(
    slot: ImageSlot,
    type: "promo" | "hero" | "category"
  ) {
    // Find the selected file for this image slot.
    const file = selectedFiles[slot.key];

    if (!file) {
      setError("Choose an image before uploading.");
      return;
    }

    setUploading(slot.key);
    setError("");
    setMessage("");

    try {
      // Prepare the image upload request.
      const formData = new FormData();
      formData.append("key", slot.key);
      formData.append("file", file);

      // Include the current image description when available.
      const currentImages =
        type === "promo"
          ? promoTiles
          : type === "hero"
            ? heroSlides
            : categoryImages;

      const currentImage = getImage(slot.key, currentImages);
      formData.append("alt", currentImage?.alt ?? "");

      // Upload the image through the protected admin endpoint.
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

      // Replace the existing image entry with the uploaded image.
      if (type === "promo") {
        setPromoTiles((previous) => [
          ...previous.filter((image) => image.key !== slot.key),
          uploadedImage,
        ]);
      } else if (type === "hero") {
        setHeroSlides((previous) => [
          ...previous.filter((image) => image.key !== slot.key),
          uploadedImage,
        ]);
      } else {
        setCategoryImages((previous) => [
          ...previous.filter((image) => image.key !== slot.key),
          uploadedImage,
        ]);
      }

      // Release the temporary preview after a successful upload.
      const oldPreviewUrl = previewUrlsRef.current[slot.key];

      if (oldPreviewUrl) {
        URL.revokeObjectURL(oldPreviewUrl);
        delete previewUrlsRef.current[slot.key];
      }

      // Remove the preview from the displayed preview state.
      setPreviewUrls((previous) => {
        const updated = { ...previous };
        delete updated[slot.key];
        return updated;
      });

      // Remove the uploaded file from the selected files state.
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

  // Save all homepage image settings to the database.
  async function saveSettings() {
    setSaving(true);
    setError("");
    setMessage("");

    try {
      // Establish the display order for every image collection.
      const promoOrder = PROMO_SLOTS.map((slot) => slot.key);
      const heroOrder = HERO_SLOTS.map((slot) => slot.key);
      const categoryOrder = CATEGORY_SLOTS.map((slot) => slot.key);

      // Keep only successfully uploaded promotional images.
      const sortedPromoTiles = promoTiles
        .filter((image) => image.imageUrl && image.publicId)
        .sort(
          (a, b) => promoOrder.indexOf(a.key) - promoOrder.indexOf(b.key)
        );

      // Keep only successfully uploaded hero images.
      const sortedHeroSlides = heroSlides
        .filter((image) => image.imageUrl && image.publicId)
        .sort(
          (a, b) => heroOrder.indexOf(a.key) - heroOrder.indexOf(b.key)
        );

      // Keep all saved category images, including the four data network images.
      const sortedCategoryImages = categoryImages
        .filter((image) => image.imageUrl && image.publicId)
        .sort(
          (a, b) =>
            categoryOrder.indexOf(a.key) - categoryOrder.indexOf(b.key)
        );

      // Send the complete homepage image settings to the API.
      const response = await fetch("/api/admin/homepage", {
        method: "PUT",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          promoTiles: sortedPromoTiles,
          heroSlides: sortedHeroSlides,
          categoryImages: sortedCategoryImages,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to save settings.");
      }

      // Refresh the component with the saved database values.
      setPromoTiles(data.settings.promoTiles ?? []);
      setHeroSlides(data.settings.heroSlides ?? []);
      setCategoryImages(data.settings.categoryImages ?? []);

      setMessage("Homepage image settings saved successfully.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save homepage settings."
      );
    } finally {
      setSaving(false);
    }
  }

  // Render a reusable image-management card.
  function renderImageSlot(
    slot: ImageSlot,
    type: "promo" | "hero" | "category"
  ) {
    // Select the image collection associated with this card.
    const images =
      type === "promo"
        ? promoTiles
        : type === "hero"
          ? heroSlides
          : categoryImages;

    // Find the saved image and selected preview for this slot.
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

        {/* Display the selected preview or currently saved image. */}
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

        {/* Allow the administrator to edit the image description. */}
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

        {/* Allow the administrator to select a replacement image. */}
        <label className="block text-sm font-medium text-gray-700">
          Choose image
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(event) => handleFileChange(slot.key, event)}
            className="mt-1 block w-full text-sm"
          />
        </label>

        {/* Upload the selected image to Cloudinary. */}
        <button
          type="button"
          onClick={() => void uploadImage(slot, type)}
          disabled={!file || uploading !== null}
          className="w-full rounded-lg bg-orange-600 px-4 py-2 font-semibold text-white hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {uploading === slot.key ? "Uploading..." : "Upload image"}
        </button>

        {/* Confirm when an image is already saved for this slot. */}
        {image?.imageUrl && !file && (
          <p className="text-xs text-green-700">
            An image is currently saved for this slot.
          </p>
        )}
      </div>
    );
  }

  // Display a loading message while settings are retrieved.
  if (loading) {
    return (
      <div className="py-12 text-center text-gray-600">
        Loading homepage image settings...
      </div>
    );
  }

  return (
    <div className="space-y-10">
      {/* Introduce the homepage image management page. */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">
          Homepage Image Management
        </h1>
        <p className="mt-2 text-sm text-gray-600">
          Upload and manage the images displayed in your homepage
          promotional tiles, hero carousel, category tiles and Data Bundles
          network cards.
        </p>
      </div>

      {/* Display upload and save feedback. */}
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

      {/* Manage the promotional homepage images. */}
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

      {/* Manage the homepage hero carousel banners. */}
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

      {/* Manage Data & Airtime and its network selection images. */}
      <section className="space-y-4">
        <div>
          <h2 className="text-xl font-bold text-gray-900">
            Data & Airtime Images
          </h2>
          <p className="text-sm text-gray-600">
            Manage the Data & Airtime homepage tile and the four network
            selection images displayed on the Data Bundles page.
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {DIGITAL_CATEGORY_SLOTS.map((slot) => renderImageSlot(slot, "category"))}
        </div>
      </section>
      {/* Keep the save button available at the bottom of the page. */}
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
