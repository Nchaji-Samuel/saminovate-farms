
"use client";

// Import React hooks and Suspense.
import {
  Suspense,
  useCallback,
  useEffect,
  useState,
} from "react";

// Import Next.js navigation tools.
import Link from "next/link";
import { useSearchParams } from "next/navigation";

// Define the safe receipt information returned by the verification API.
type DataBundleReceipt = {
  reference: string;
  paymentStatus: string;
  orderStatus: string;
  payerNumber?: string;
  beneficiaryNumber: string;
  network: string;
  productType: string;
  sizeLabel: string;
  total: number;
  currency: string;
  paidAt: string | null;
  createdAt: string;
};

// Define the safe response returned by the verification API.
type VerificationResponse = {
  success?: boolean;
  paymentStatus?: string;
  message?: string;
  error?: string;
  receipt?: DataBundleReceipt;
};

// Format amounts in Ghana cedis.
function formatAmount(amount: number, currency: string): string {
  return new Intl.NumberFormat("en-GH", {
    style: "currency",
    currency,
  }).format(amount);
}

// Format transaction dates for the receipt.
function formatDate(value: string | null): string {
  if (!value) return "Not available";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Not available";
  }

  return new Intl.DateTimeFormat("en-GH", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

// Convert network identifiers into readable names.
function getNetworkName(network: string): string {
  const names: Record<string, string> = {
    mtn: "MTN",
    telecel: "Telecel",
    airteltigo: "AirtelTigo",
  };

  return names[network.toLowerCase()] || network;
}

// Convert the product category into a readable label.
function getProductTypeName(productType: string): string {
  const names: Record<string, string> = {
    standard: "Standard Data",
    ishare: "iShare",
    bigtime: "BigTime",
  };

  return names[productType.toLowerCase()] || productType;
}

// Convert the fulfilment status into customer-friendly wording.
function getDeliveryStatus(orderStatus: string): string {
  switch (orderStatus.toLowerCase()) {
    case "delivered":
      return "Delivered";

    case "processing":
      return "Processing";

    case "cancelled":
      return "Cancelled";

    case "failed":
      return "Requires support";

    default:
      return "Awaiting manual delivery";
  }
}

// Provide an accurate explanation based on the latest order status.
function getDeliveryMessage(orderStatus: string): string {
  switch (orderStatus.toLowerCase()) {
    case "delivered":
      return "Your data bundle order has been marked as delivered by SAMINOVATE.";

    case "cancelled":
    case "failed":
      return "Your order requires attention. Please contact SAMINOVATE support for assistance.";

    default:
      return "Your payment is confirmed. SAMINOVATE will manually process and send the data bundle to the recipient number above. Payment confirmation does not mean the data has already been delivered.";
  }
}

// Display the payment verification page content.
function VerificationContent() {
  // Read the Paystack reference from the callback URL.
  const searchParams = useSearchParams();

  // Track whether the verification request is running.
  const [loading, setLoading] = useState(true);

  // Track whether payment has been confirmed by the server.
  const [verified, setVerified] = useState(false);

  // Store the customer-facing verification message.
  const [message, setMessage] = useState("Checking your payment...");

  // Store a safe error message when verification fails.
  const [error, setError] = useState("");

  // Store the receipt returned by the server after payment confirmation.
  const [receipt, setReceipt] = useState<DataBundleReceipt | null>(null);

  // Retrieve and verify the payment using its reference.
  const verifyPayment = useCallback(async () => {
    // Read the reference returned by Paystack.
    const reference =
      searchParams.get("reference") ||
      searchParams.get("trxref");

    // Stop if the callback URL has no reference.
    if (!reference) {
      setVerified(false);
      setReceipt(null);
      setError("No payment reference was provided.");
      setLoading(false);
      return;
    }

    // Start the loading state and clear previous errors.
    setLoading(true);
    setError("");

    try {
      // Ask our server for the safe payment status and receipt.
      const response = await fetch(
        `/api/data-bundles/verify?reference=${encodeURIComponent(reference)}`,
        {
          method: "GET",
          cache: "no-store",
          credentials: "same-origin",
        }
      );

      // Read the safe verification response.
      const result =
        (await response.json()) as VerificationResponse;

      // Display an error if the server request failed.
      if (!response.ok) {
        throw new Error(
          result.error ||
            result.message ||
            "Unable to verify your payment."
        );
      }

      // Only display a receipt when the server confirms payment
      // and provides the corresponding verified receipt details.
      if (
        result.success === true &&
        result.paymentStatus === "paid" &&
        result.receipt?.paymentStatus === "paid"
      ) {
        setVerified(true);
        setReceipt(result.receipt);
        setMessage(
          result.message ||
            "Your payment was confirmed successfully."
        );
      } else {
        // Do not show a receipt while payment remains unconfirmed.
        setVerified(false);
        setReceipt(null);
        setMessage(
          result.message ||
            "Your payment is still being checked. Please try again shortly."
        );
      }
    } catch (err) {
      // Keep the customer informed without exposing technical details.
      setVerified(false);
      setReceipt(null);
      setError(
        err instanceof Error
          ? err.message
          : "Unable to verify your payment."
      );
    } finally {
      // Stop the loading indicator.
      setLoading(false);
    }
  }, [searchParams]);

  // Check the payment after the component has mounted.
  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void verifyPayment();
    }, 0);

    // Cancel the scheduled request if the component unmounts.
    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [verifyPayment]);

  // Open the browser's print dialog for the verified receipt.
  function printReceipt() {
    window.print();
  }

  // Display the customer-facing verification page.
  return (
    <main className="min-h-screen bg-gray-50 px-4 py-12 print:bg-white print:p-0">
      <div className="mx-auto max-w-xl">
        <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm print:overflow-visible print:rounded-none print:border-0 print:shadow-none">
          {/* Display the payment status heading. */}
          <div className="border-b border-gray-100 px-6 py-10 text-center print:hidden">
            <div
              className={`mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full text-3xl ${
                loading
                  ? "bg-blue-100 text-blue-700"
                  : verified
                    ? "bg-green-100 text-green-700"
                    : error
                      ? "bg-red-100 text-red-700"
                      : "bg-amber-100 text-amber-700"
              }`}
            >
              {loading
                ? "..."
                : verified
                  ? "\u2713"
                  : error
                    ? "!"
                    : "\u2026"}
            </div>

            <h1 className="text-2xl font-bold text-gray-900">
              {loading
                ? "Verifying Payment"
                : verified
                  ? "Payment Successful"
                  : error
                    ? "Unable to Confirm Payment"
                    : "Payment Processing"}
            </h1>

            <p className="mt-3 text-sm leading-6 text-gray-600">
              {loading
                ? "Please wait while we check your transaction."
                : error || message}
            </p>
          </div>

          {/* Display the verified receipt only after successful payment. */}
          {verified && receipt && (
            <div className="print-receipt px-6 py-7">
              {/* Display the SAMINOVATE receipt heading. */}
              <div className="border-b border-dashed border-gray-300 pb-5 text-center">
                <h2 className="text-2xl font-extrabold tracking-wide text-green-800">
                  SAMINOVATE
                </h2>

                <p className="mt-1 text-sm font-semibold text-gray-700">
                  FARMS
                </p>

                <p className="mt-3 text-xs uppercase tracking-widest text-gray-500">
                  Data Bundle Payment Receipt
                </p>

                <div className="mt-4 inline-flex rounded-full bg-green-100 px-4 py-1.5 text-sm font-bold text-green-800 print:border print:border-green-700">
                  Payment Successful
                </div>
              </div>

              {/* Display the purchased bundle details. */}
              <div className="space-y-4 border-b border-dashed border-gray-300 py-5">
                <div className="flex justify-between gap-4 text-sm">
                  <span className="text-gray-500">Network</span>
                  <span className="text-right font-semibold text-gray-900">
                    {getNetworkName(receipt.network)}
                  </span>
                </div>

                <div className="flex justify-between gap-4 text-sm">
                  <span className="text-gray-500">Bundle</span>
                  <span className="text-right font-semibold text-gray-900">
                    {receipt.sizeLabel}
                  </span>
                </div>

                <div className="flex justify-between gap-4 text-sm">
                  <span className="text-gray-500">Bundle Type</span>
                  <span className="text-right font-semibold text-gray-900">
                    {getProductTypeName(receipt.productType)}
                  </span>
                </div>

                <div className="flex justify-between gap-4 text-sm">
                  <span className="text-gray-500">Payer MoMo Number</span>
                  <span className="text-right font-semibold text-gray-900">
                    {receipt.payerNumber || "Not provided"}
                  </span>
                </div>

                <div className="flex justify-between gap-4 text-sm">
                  <span className="text-gray-500">Recipient Number</span>
                  <span className="text-right font-semibold text-gray-900">
                    {receipt.beneficiaryNumber}
                  </span>
                </div>
              </div>

              {/* Display the payment amount and transaction details. */}
              <div className="space-y-4 border-b border-dashed border-gray-300 py-5">
                <div className="flex justify-between gap-4">
                  <span className="text-sm text-gray-500">
                    Amount Paid
                  </span>

                  <span className="text-xl font-extrabold text-green-800">
                    {formatAmount(receipt.total, receipt.currency)}
                  </span>
                </div>

                <div className="flex justify-between gap-4 text-sm">
                  <span className="text-gray-500">Payment Reference</span>
                  <span className="max-w-[65%] break-all text-right font-mono text-xs font-semibold text-gray-900">
                    {receipt.reference}
                  </span>
                </div>

                <div className="flex justify-between gap-4 text-sm">
                  <span className="text-gray-500">Payment Date</span>
                  <span className="text-right font-semibold text-gray-900">
                    {formatDate(receipt.paidAt)}
                  </span>
                </div>

                <div className="flex justify-between gap-4 text-sm">
                  <span className="text-gray-500">Payment Method</span>
                  <span className="font-semibold text-gray-900">
                    Paystack
                  </span>
                </div>
              </div>

              {/* Clearly separate payment from manual data delivery. */}
              <div className="mt-5 rounded-lg border border-amber-200 bg-amber-50 p-4 print:border-gray-300 print:bg-white">
                <p className="text-sm font-bold text-gray-900">
                  Data Delivery Status
                </p>

                <p className="mt-1 text-sm font-semibold text-amber-800 print:text-gray-900">
                  {getDeliveryStatus(receipt.orderStatus)}
                </p>

                <p className="mt-2 text-xs leading-5 text-gray-600">
                  {getDeliveryMessage(receipt.orderStatus)}
                </p>
              </div>

              {/* Display a receipt footer. */}
              <div className="pt-6 text-center">
                <p className="text-sm font-semibold text-gray-800">
                  Thank you for choosing SAMINOVATE Farms.
                </p>

                <p className="mt-1 text-xs text-gray-500">
                  Please keep this receipt for your records.
                </p>
              </div>
            </div>
          )}

          {/* Display messages when payment is not yet confirmed. */}
          {!verified && (
            <div className="space-y-4 px-6 py-7">
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                Payment confirmation may take a short time.
                If money has been deducted but your payment
                remains unconfirmed, please contact our support
                team before attempting another purchase.
              </div>
            </div>
          )}

          {/* Keep interactive controls out of printed receipts. */}
          <div className="space-y-3 px-6 pb-7 print:hidden">
            {/* Allow customers to save a confirmed receipt as PDF. */}
            {verified && receipt && (
              <>
                <button
                  type="button"
                  onClick={printReceipt}
                  className="w-full rounded-lg bg-green-700 px-5 py-3 text-sm font-semibold text-white transition hover:bg-green-800"
                >
                  Download Receipt (PDF)
                </button>

                <p className="text-center text-xs leading-5 text-gray-500">
                  Your receipt will open in the print window. Select
                  &quot;Save as PDF&quot; to save it to your device.
                </p>
              </>
            )}

            {/* Allow customers to check their payment again. */}
            {!verified && (
              <button
                type="button"
                onClick={() => void verifyPayment()}
                disabled={loading}
                className="w-full rounded-lg border border-gray-300 px-5 py-3 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? "Checking..." : "Check Payment Again"}
              </button>
            )}

            {/* Return customers to the SAMINOVATE homepage. */}
            <Link
              href="/"
              className="block w-full rounded-lg bg-green-700 px-5 py-3 text-center text-sm font-semibold text-white transition hover:bg-green-800"
            >
              Continue Shopping
            </Link>
          </div>
        </section>

        {/* Provide a route to customer support. */}
        <p className="mt-6 text-center text-sm text-gray-500 print:hidden">
          Need help?{" "}
          <Link
            href="/contact"
            className="font-semibold text-green-700 hover:underline"
          >
            Contact SAMINOVATE
          </Link>
        </p>
      </div>
    </main>
  );
}

// Wrap the search-parameter page in Suspense for Next.js rendering.
export default function DataBundleVerificationPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
          <p className="text-sm text-gray-600">
            Loading payment confirmation...
          </p>
        </main>
      }
    >
      <VerificationContent />
    </Suspense>
  );
}
