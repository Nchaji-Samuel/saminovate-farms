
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

type StoreReceipt = {
  reference: string;
  paymentStatus: string;
  orderStatus: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  deliveryRegion: string;
  deliveryDistrict?: string;
  items: Array<{
    productId: number;
    name: string;
    unitPrice: number;
    quantity: number;
    subtotal: number;
  }>;
  itemsTotal: number;
  deliveryFee: number;
  total: number;
  currency: string;
  paidAt: string | null;
  createdAt: string;
  inventoryReviewRequired: boolean;
};

type VerificationResult = {
  success: boolean;
  paid?: boolean;
  message?: string;
  receipt?: StoreReceipt;
};

type VerificationStatus =
  | "checking"
  | "success"
  | "pending"
  | "error";

function formatMoney(amount: number, currency = "GHS") {
  return new Intl.NumberFormat("en-GH", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

function formatDate(value: string | null) {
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

  const [receipt, setReceipt] =
    useState<StoreReceipt | null>(null);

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
        data.paid === true &&
        data.receipt?.paymentStatus === "paid"
      ) {
        clear();
        setReceipt(data.receipt);
        setStatus("success");
        setMessage(
          data.message || "Your payment has been confirmed successfully."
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

  function downloadReceipt() {
    window.print();
  }

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 items-center justify-center p-3 sm:p-5 print:block print:max-w-none print:p-0">
      <section
        className="w-full min-w-0 rounded-xl bg-white p-5 text-center shadow-sm sm:p-8 print:rounded-none print:p-4 print:shadow-none"
        aria-live="polite"
      >
        {status === "checking" && (
          <div
            className="mx-auto mb-5 h-10 w-10 animate-spin rounded-full border-4 border-gray-200 border-t-green-700 print:hidden"
            role="status"
            aria-label="Checking payment"
          />
        )}

        {status === "success" && (
          <div
            className="mb-5 text-5xl font-bold text-green-700 print:hidden"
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
            className="mb-5 text-5xl font-bold text-red-600 print:hidden"
            aria-label="Error"
          >
            !
          </div>
        )}

        <h1 className="break-words text-xl font-bold sm:text-2xl print:hidden">
          {status === "checking" && "Verifying payment"}
          {status === "success" && "Payment successful"}
          {status === "pending" && "Payment pending"}
          {status === "error" && "Verification unsuccessful"}
        </h1>

        <p className="mx-auto mt-3 max-w-lg break-words text-sm leading-6 text-gray-600 sm:text-base print:hidden">
          {message}
        </p>

        {reference && status !== "success" && (
          <div className="mt-5 rounded-lg bg-gray-50 p-3 print:hidden">
            <p className="text-xs font-medium text-gray-500">
              Payment reference
            </p>

            <p className="mt-1 break-all text-xs text-gray-700 sm:text-sm">
              {reference}
            </p>
          </div>
        )}

        {status === "success" && receipt && (
          <div className="mt-6 text-left print:mt-0">
            {/* Receipt heading */}
            <div className="border-b-2 border-green-700 pb-5 text-center">
              <p className="text-2xl font-extrabold tracking-wide text-green-800">
                SAMINOVATE
              </p>

              <p className="mt-1 text-xs font-medium tracking-widest text-gray-500">
                FARMS
              </p>

              <h2 className="mt-5 text-xl font-bold text-gray-900">
                PAYMENT RECEIPT
              </h2>

              <p className="mt-2 text-sm font-semibold text-green-700">
                PAYMENT SUCCESSFUL
              </p>

              <p className="mt-1 text-xs text-gray-500">
                Thank you for shopping with us.
              </p>
            </div>

            {/* Receipt reference and dates */}
            <div className="grid grid-cols-1 gap-4 border-b border-gray-200 py-5 sm:grid-cols-2">
              <div>
                <p className="text-xs text-gray-500">
                  Order / Payment Reference
                </p>
                <p className="mt-1 break-all text-sm font-semibold text-gray-900">
                  {receipt.reference}
                </p>
              </div>

              <div>
                <p className="text-xs text-gray-500">
                  Payment Date
                </p>
                <p className="mt-1 text-sm font-semibold text-gray-900">
                  {formatDate(receipt.paidAt)}
                </p>
              </div>

              <div>
                <p className="text-xs text-gray-500">
                  Payment Method
                </p>
                <p className="mt-1 text-sm font-semibold text-gray-900">
                  Paystack
                </p>
              </div>

              <div>
                <p className="text-xs text-gray-500">
                  Payment Status
                </p>
                <p className="mt-1 text-sm font-semibold capitalize text-green-700">
                  {receipt.paymentStatus}
                </p>
              </div>
            </div>

            {/* Customer details */}
            <div className="border-b border-gray-200 py-5">
              <h3 className="mb-3 text-sm font-bold text-gray-900">
                Customer Details
              </h3>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <p className="text-xs text-gray-500">
                    Customer Name
                  </p>
                  <p className="mt-1 text-sm font-medium text-gray-800">
                    {receipt.customerName}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-gray-500">
                    Phone Number
                  </p>
                  <p className="mt-1 text-sm font-medium text-gray-800">
                    {receipt.customerPhone}
                  </p>
                </div>

                <div className="sm:col-span-2">
                  <p className="text-xs text-gray-500">
                    Delivery Address
                  </p>
                  <p className="mt-1 break-words text-sm font-medium text-gray-800">
                    {receipt.deliveryAddress}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-gray-500">
                    Region
                  </p>
                  <p className="mt-1 text-sm font-medium text-gray-800">
                    {receipt.deliveryRegion}
                  </p>
                </div>

                {receipt.deliveryDistrict && (
                  <div>
                    <p className="text-xs text-gray-500">
                      District
                    </p>
                    <p className="mt-1 text-sm font-medium text-gray-800">
                      {receipt.deliveryDistrict}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Purchased items */}
            <div className="border-b border-gray-200 py-5">
              <h3 className="mb-4 text-sm font-bold text-gray-900">
                Items Purchased
              </h3>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[320px] text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-gray-200 text-gray-500">
                      <th className="py-3 pr-2 font-medium">
                        Product
                      </th>
                      <th className="px-2 py-3 text-center font-medium">
                        Qty
                      </th>
                      <th className="py-3 pl-2 text-right font-medium">
                        Subtotal
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {receipt.items.map((item, index) => (
                      <tr
                        key={`${item.productId}-${index}`}
                        className="border-b border-gray-100"
                      >
                        <td className="py-3 pr-2 font-medium text-gray-800">
                          {item.name}
                          <p className="mt-1 text-xs font-normal text-gray-500">
                            {formatMoney(
                              item.unitPrice,
                              receipt.currency
                            )}{" "}
                            each
                          </p>
                        </td>

                        <td className="px-2 py-3 text-center text-gray-700">
                          {item.quantity}
                        </td>

                        <td className="py-3 pl-2 text-right font-medium text-gray-800">
                          {formatMoney(
                            item.subtotal,
                            receipt.currency
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Payment totals */}
            <div className="space-y-3 border-b border-gray-200 py-5">
              <div className="flex justify-between gap-3 text-sm">
                <span className="text-gray-600">
                  Items Total
                </span>
                <span className="font-medium text-gray-900">
                  {formatMoney(
                    receipt.itemsTotal,
                    receipt.currency
                  )}
                </span>
              </div>

              <div className="flex justify-between gap-3 text-sm">
                <span className="text-gray-600">
                  Delivery Fee
                </span>
                <span className="font-medium text-gray-900">
                  {formatMoney(
                    receipt.deliveryFee,
                    receipt.currency
                  )}
                </span>
              </div>

              <div className="flex justify-between gap-3 border-t border-gray-200 pt-4">
                <span className="font-bold text-gray-900">
                  Total Paid
                </span>
                <span className="text-lg font-extrabold text-green-800">
                  {formatMoney(
                    receipt.total,
                    receipt.currency
                  )}
                </span>
              </div>
            </div>

            {/* Order fulfilment information */}
            <div className="mt-5 rounded-lg bg-gray-50 p-4 print:border print:border-gray-200">
              <p className="text-sm font-bold text-gray-900">
                Order Status
              </p>

              <p className="mt-1 text-sm capitalize text-gray-700">
                {receipt.orderStatus}
              </p>

              {receipt.inventoryReviewRequired && (
                <p className="mt-3 text-sm leading-6 text-amber-700">
                  Your payment has been received. We are reviewing
                  product availability before proceeding with your
                  order. Our team will follow up with you.
                </p>
              )}

              {!receipt.inventoryReviewRequired && (
                <p className="mt-3 text-sm leading-6 text-gray-600">
                  Your payment is confirmed. Please keep this
                  receipt for your records.
                </p>
              )}
            </div>

            {/* Receipt footer */}
            <div className="mt-6 border-t border-gray-200 pt-5 text-center">
              <p className="text-sm font-semibold text-green-800">
                Thank you for choosing SAMINOVATE Farms!
              </p>

              <p className="mt-2 text-xs text-gray-500">
                Farm fresh produce and everyday essentials,
                delivered across Ghana.
              </p>

              <p className="mt-3 text-xs text-gray-400">
                This receipt confirms your payment.
              </p>
            </div>

            {/* Actions - hidden when printing */}
            <div className="mt-7 flex flex-col gap-3 sm:flex-row print:hidden">
              <button
                type="button"
                onClick={downloadReceipt}
                className="flex-1 rounded-lg bg-green-700 px-5 py-3 text-sm font-semibold text-white transition hover:bg-green-800 focus:outline-none focus:ring-2 focus:ring-green-600 focus:ring-offset-2"
              >
                Download Receipt (PDF)
              </button>

              <Link
                href="/"
                className="flex-1 rounded-lg border border-green-700 px-5 py-3 text-center text-sm font-semibold text-green-800 transition hover:bg-green-50"
              >
                Continue Shopping
              </Link>
            </div>

            <p className="mt-3 text-center text-xs text-gray-500 print:hidden">
              Select &quot;Save as PDF&quot; in the print window to save
              your receipt to your device.
            </p>
          </div>
        )}

        {(status === "pending" || status === "error") && (
          <div className="mx-auto mt-6 flex w-full max-w-sm flex-col gap-3 print:hidden">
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
