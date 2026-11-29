"use client";

import { useSearchParams } from "next/navigation";

const messages: Record<string, string> = {
  google_not_configured:
    "Google sign-in is not set up on this site yet. Please use email for now.",
  google_cancelled: "Google sign-in was cancelled.",
  google_failed: "Google sign-in failed. Please try again.",
};

export default function AuthNotice() {
  const params = useSearchParams();
  const code = params.get("error");
  const message = code ? messages[code] : undefined;

  if (message) {
    return (
      <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
        {message}
      </p>
    );
  }

  if (params.get("next") === "/checkout") {
    return (
      <p role="status" className="mb-4 rounded-lg bg-green-50 p-3 text-sm text-green-800">
        Sign in or create an account to complete your order. Your cart is saved.
      </p>
    );
  }

  return null;
}