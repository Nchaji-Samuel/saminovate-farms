"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";

const KEY = "sf_cookie_consent";
const CONSENT_EVENT = "sf-cookie-consent";

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(CONSENT_EVENT, callback);

  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(CONSENT_EVENT, callback);
  };
}

function getSnapshot() {
  try {
    return localStorage.getItem(KEY) !== "accepted";
  } catch {
    return true;
  }
}

function getServerSnapshot() {
  return false;
}

export default function CookieBanner() {
  const show = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot
  );

  function accept() {
    try {
      localStorage.setItem(KEY, "accepted");
    } catch {
      // Continue even if browser storage is unavailable.
    }

    window.dispatchEvent(new Event(CONSENT_EVENT));
  }

  if (!show) return null;

  return (
    <div
      role="dialog"
      aria-label="Cookie notice"
      className="fixed bottom-4 left-4 right-4 z-50 max-w-sm rounded-xl bg-white p-5 text-gray-900 shadow-2xl"
    >
      <h2 className="text-lg font-semibold">
        This website uses cookies
      </h2>

      <p className="mt-2 text-sm text-gray-600">
        We use cookies to keep you signed in and remember your cart.
        Read our{" "}
        <Link href="/privacy" className="text-blue-700 underline">
          Privacy notice
        </Link>
        .
      </p>

      <button
        type="button"
        onClick={accept}
        className="mt-4 rounded bg-green-700 px-4 py-2 text-sm font-semibold text-white hover:bg-green-800"
      >
        Accept cookies
      </button>
    </div>
  );
}