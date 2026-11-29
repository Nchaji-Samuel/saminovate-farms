
"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { DEFAULT_REGION, REGIONS } from "@/lib/delivery";

const KEY = "sf_region";
const REGION_EVENT = "sf-region-change";

let currentRegion = DEFAULT_REGION;

function getRegionSnapshot(): string {
  if (typeof window === "undefined") {
    return DEFAULT_REGION;
  }

  try {
    const saved = localStorage.getItem(KEY);

    if (saved && REGIONS.some((region) => region.name === saved)) {
      currentRegion = saved;
      return saved;
    }
  } catch {
    // Use the in-memory value if storage is unavailable.
  }

  return currentRegion;
}

function getServerRegionSnapshot(): string {
  return DEFAULT_REGION;
}

function subscribeToRegion(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(REGION_EVENT, callback);

  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(REGION_EVENT, callback);
  };
}

function saveRegion(value: string) {
  currentRegion = value;

  try {
    localStorage.setItem(KEY, value);
  } catch {
    // Keep the in-memory selection if storage is unavailable.
  }

  window.dispatchEvent(new Event(REGION_EVENT));
}

export default function DeliveryPanel({
  returnable,
}: {
  returnable: boolean;
}) {
  const region = useSyncExternalStore(
    subscribeToRegion,
    getRegionSnapshot,
    getServerRegionSnapshot
  );

  const current =
    REGIONS.find((item) => item.name === region) ?? REGIONS[0];

  return (
    <section aria-label="Delivery and returns" className="min-w-0 rounded-xl bg-white shadow-sm">
      <h2 className="border-b px-4 py-3 text-xs font-bold tracking-wide text-gray-700">
        DELIVERY &amp; RETURNS
      </h2>

      <div className="min-w-0 space-y-4 p-3 text-sm sm:p-4">
        <label className="block min-w-0">
          <span className="mb-2 block font-semibold">
            Choose your region
          </span>

          <select
            value={region}
            onChange={(event) => saveRegion(event.target.value)}
            aria-label="Choose delivery region"
            className="min-h-11 w-full min-w-0 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100"
          >
            {REGIONS.map((item) => (
              <option key={item.name} value={item.name}>
                {item.name}
              </option>
            ))}
          </select>
        </label>

        <div className="min-w-0 rounded-lg bg-gray-50 p-3">
          <p className="font-semibold">Door delivery</p>

          <p className="mt-1 break-words">
            Delivery fee: <strong>GH₵ {current.fee}</strong>
          </p>

          <p className="mt-1 break-words text-gray-600">
            Estimated: {current.days}
          </p>

          <p className="mt-2 break-words text-xs text-gray-500">
            Demo fees. The final fee is confirmed at checkout.
          </p>
        </div>

        <div className="min-w-0 rounded-lg bg-gray-50 p-3">
          <p className="font-semibold">Return policy</p>

          <p className="mt-1 break-words text-gray-700">
            {returnable
              ? "You can return items that arrive damaged, faulty or incorrect."
              : "This item is non-returnable. If it arrives damaged or incorrect, contact us the same day."}{" "}
            <Link
              href="/returns"
              className="font-medium text-green-700 underline"
            >
              Details
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}
