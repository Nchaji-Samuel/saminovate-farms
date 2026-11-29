
"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { useCart } from "@/components/CartProvider";

type VerificationResult = {
  success: boolean;
  paid?: boolean;
  message?: string;
};

type VerificationStatus =
  | "checking"
  | "success"
  | "pending"
  | "error";

function PaymentVerificationContent() {
  const searchParams = useSearchParams();
  const reference = searchParams.get("reference");
  const { clear } = useCart();

  const requestInProgress = useRef(false);

  const [status, setStatus] =
    useState<VerificationStatus>("checking");

  const [message, setMessage] = useState(
    "Checking your payment..."
  );

  const verifyPayment = useCallback(async () => {
    if (requestInProgress.current) return;

    if (
      !reference ||
      reference.length > 100 ||
      !/^SF-[a-f0-9]+$/i.test(reference)
    ) {
      setStatus("error");
      setMessage("The payment reference is missing or invalid.");
      return;
    }

    requestInProgress.current = true;
    setStatus("checking");
    setMessage("Checking your payment...");

    try {
      const response = await fetch(
        `/api/payments/verify?reference=${encodeURIComponent(reference)}`,
        {
          method: "POST",
          cache: "no-store",
        }
      );

      const data =
        (await response.json()) as VerificationResult;

      if (
        response.ok &&
        data.success &&
        data.paid === true
      ) {
        clear();
        setStatus("success");
        setMessage(
          "Your payment has been confirmed successfully."
        );
        return;
      }

      if (response.ok && data.paid === false) {
        setStatus("pending");
        setMessage(
          data.message || "Your payment is not confirmed yet."
        );
        return;
      }

      setStatus("error");
      setMessage(
        data.message || "We could not verify your payment."
      );
    } catch {
      setStatus("error");
      setMessage(
        "We could not reach the payment verification service. Please try again."
      );
    } finally {
      requestInProgress.current = false;
    }
  }, [reference, clear]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void verifyPayment();
    }, 0);

    return () => window.clearTimeout(timer);
  }, [verifyPayment]);

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 items-center justify-center p-3 sm:p-5">
      <section
        className="w-full min-w-0 rounded-xl bg-white p-5 text-center shadow-sm sm:p-8"
        aria-live="polite"
      >
        {status === "checking" && (
          <div
            className="mx-auto mb-5 h-10 w-10 animate-spin rounded-full border-4 border-gray-200 border-t-green-700"
            role="status"
            aria-label="Checking payment"
          />
        )}

        {status === "success" && (
          <div
            className="mb-5 text-5xl font-bold text-green-700"
            aria-label="Success"
          >
            ✓
          </div>
        )}

        {status === "pending" && (
          <div
            className="mb-5 text-5xl font-bold text-amber-600"
            aria-label="Pending"
          >
            !
          </div>
        )}

        {status === "error" && (
          <div
            className="mb-5 text-5xl font-bold text-red-600"
            aria-label="Error"
          >
            !
          </div>
        )}

        <h1 className="break-words text-xl font-bold sm:text-2xl">
          {status === "checking" && "Verifying payment"}
          {status === "success" && "Payment successful"}
          {status === "pending" && "Payment pending"}
          {status === "error" && "Verification unsuccessful"}
        </h1>

        <p className="mx-auto mt-3 max-w-lg break-words text-sm leading-6 text-gray-600 sm:text-base">
          {message}
        </p>

        {reference && (
          <div className="mt-5 rounded-lg bg-gray-50 p-3">
            <p className="text-xs font-medium text-gray-500">
              Payment reference
            </p>

            <p className="mt-1 break-all text-xs text-gray-700 sm:text-sm">
              {reference}
            </p>
          </div>
        )}

        {status === "success" && (
          <Link
            href="/"
            className="mt-6 inline-flex w-full items-center justify-center rounded-lg bg-green-700 px-6 py-3 text-sm font-semibold text-white transition hover:bg-green-800 focus:outline-none focus:ring-2 focus:ring-green-600 focus:ring-offset-2 sm:w-auto sm:text-base"
          >
            Continue shopping
          </Link>
        )}

        {(status === "pending" || status === "error") && (
          <div className="mx-auto mt-6 flex w-full max-w-sm flex-col gap-3">
            <button
              type="button"
              onClick={() => void verifyPayment()}
              className="w-full rounded-lg bg-green-700 px-6 py-3 text-sm font-semibold text-white transition hover:bg-green-800 focus:outline-none focus:ring-2 focus:ring-green-600 focus:ring-offset-2 sm:text-base"
            >
              Check payment again
            </button>

            <Link
              href="/cart"
              className="rounded-lg px-4 py-2 text-sm font-medium text-green-700 underline hover:text-green-800"
            >
              Return to cart
            </Link>
          </div>
        )}
      </section>
    </main>
  );
}

export default function PaymentVerificationPage() {
  return (
    <Suspense
      fallback={
        <main className="flex flex-1 items-center justify-center p-4 sm:p-6">
          <p className="text-center text-sm text-gray-600">
            Loading payment verification...
          </p>
        </main>
      }
    >
      <PaymentVerificationContent />
    </Suspense>
  );
}
