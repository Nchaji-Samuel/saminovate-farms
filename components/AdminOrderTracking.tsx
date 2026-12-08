"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Props = {
  orderId: string;
  orderStatus: string;
  paymentStatus: string;
  trackingLocation?: string | null;
  estimatedDeliveryAt?: string | null;
};

export default function AdminOrderTracking({
  orderId,
  orderStatus,
  paymentStatus,
  trackingLocation,
  estimatedDeliveryAt,
}: Props) {
  const router = useRouter();

  const [location, setLocation] = useState(trackingLocation ?? "");
  const [deliveryDate, setDeliveryDate] = useState(
    estimatedDeliveryAt
      ? new Date(estimatedDeliveryAt).toISOString().slice(0, 10)
      : ""
  );
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const canUpdate =
    paymentStatus === "paid" &&
    (orderStatus === "processing" || orderStatus === "shipped");

  async function saveTracking() {
    if (!canUpdate || saving) return;

    if (!location.trim()) {
      setError("Enter the current delivery location.");
      setMessage("");
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/admin/orders/tracking", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          orderId,
          location: location.trim(),
          estimatedDeliveryAt: deliveryDate || null,
          note: note.trim(),
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          typeof result.message === "string"
            ? result.message
            : "Unable to update tracking."
        );
      }

      setMessage("Tracking information saved.");
      setNote("");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to update tracking."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mt-3 rounded-lg border border-gray-200 bg-gray-50 p-3">
      <p className="mb-2 text-sm font-semibold text-gray-800">
        Delivery tracking
      </p>

      {!canUpdate ? (
        <p className="text-xs text-gray-600">
          Tracking updates are available for paid orders that are processing
          or shipped.
        </p>
      ) : (
        <div className="space-y-2">
          <div>
            <label
              htmlFor={`tracking-location-${orderId}`}
              className="mb-1 block text-xs font-medium text-gray-700"
            >
              Current delivery location
            </label>
            <input
              id={`tracking-location-${orderId}`}
              type="text"
              maxLength={120}
              value={location}
              onChange={(event) => setLocation(event.target.value)}
              placeholder="e.g. Tamale distribution centre"
              className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label
              htmlFor={`tracking-date-${orderId}`}
              className="mb-1 block text-xs font-medium text-gray-700"
            >
              Estimated delivery date
            </label>
            <input
              id={`tracking-date-${orderId}`}
              type="date"
              value={deliveryDate}
              onChange={(event) => setDeliveryDate(event.target.value)}
              className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label
              htmlFor={`tracking-note-${orderId}`}
              className="mb-1 block text-xs font-medium text-gray-700"
            >
              Update note (optional)
            </label>
            <textarea
              id={`tracking-note-${orderId}`}
              maxLength={300}
              rows={2}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="A short update for the customer"
              className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500"
            />
          </div>

          <button
            type="button"
            onClick={saveTracking}
            disabled={saving}
            className="w-full rounded-md bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? "Saving..." : "Save tracking update"}
          </button>

          {message && (
            <p role="status" className="text-xs text-green-700">
              {message}
            </p>
          )}

          {error && (
            <p role="alert" className="text-xs text-red-600">
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
