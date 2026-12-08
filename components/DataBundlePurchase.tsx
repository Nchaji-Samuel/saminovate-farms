"use client";

// Import React hooks for component state and data loading.
import { useCallback, useEffect, useState } from "react";

// Import Next.js Link for navigation.
import Link from "next/link";

// Reuse the shared image component with automatic fallback handling.
import SafeImage from "./SafeImage";

// Define the supported network names.
type Network = "mtn" | "telecel" | "airteltigo";

// Define the supported AirtelTigo bundle categories.
type ProductType = "standard" | "ishare" | "bigtime";

// Define the network page properties.
type DataBundlePurchaseProps = {
  network: Network;
  productType?: ProductType;
};

// Define the structure of a bundle plan returned by the API.
type DataPlan = {
  _id: string;
  network: Network;
  productType: ProductType;
  sizeLabel: string;
  sizeMB: number;
  price: number;
};

// Define the API response structure.
type PlansResponse = {
  success: boolean;
  network?: {
    id: string;
    name: string;
    logoUrl?: string;
  };
  plans?: DataPlan[];
  error?: string;
};

// Define the payment API response structure.
type PaymentResponse = {
  success?: boolean;
  authorizationUrl?: string;
  reference?: string;
  error?: string;
};

// Provide consistent network branding.
const NETWORK_BRANDING: Record<
  Network,
  { name: string; color: string; light: string }
> = {
  mtn: {
    name: "MTN",
    color: "bg-yellow-400",
    light: "bg-yellow-50",
  },
  telecel: {
    name: "Telecel",
    color: "bg-red-600",
    light: "bg-red-50",
  },
  airteltigo: {
    name: "AirtelTigo",
    color: "bg-blue-700",
    light: "bg-blue-50",
  },
};

// Reusable styling for form inputs.
const inputClass =
  "w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-gray-900 outline-none transition focus:border-green-600 focus:ring-2 focus:ring-green-100";

// Format prices in Ghana cedis.
function formatPrice(price: number): string {
  return `GH\u20B5${price.toFixed(2)}`;
}

// Convert product type into a readable heading.
function getProductTypeLabel(productType: ProductType): string {
  if (productType === "ishare") return "iShare";
  if (productType === "bigtime") return "BigTime";
  return "Standard Data";
}

// Display the reusable customer purchase interface.
export default function DataBundlePurchase({
  network,
  productType = "standard",
}: DataBundlePurchaseProps) {
  // Store available plans.
  const [plans, setPlans] = useState<DataPlan[]>([]);

  // Store the selected plan ID.
  const [selectedPlanId, setSelectedPlanId] = useState("");

  // Store the mobile-money number of the person making payment.
  const [payerNumber, setPayerNumber] = useState("");

  // Store the number that should receive the data bundle.
  const [beneficiaryNumber, setBeneficiaryNumber] = useState("");

  // Track plan loading.
  const [loading, setLoading] = useState(true);

  // Track payment initialization.
  const [paying, setPaying] = useState(false);

  // Store API and validation errors.
  const [error, setError] = useState("");

  // Store the network display name.
  const [networkName, setNetworkName] = useState(
    NETWORK_BRANDING[network].name
  );

  // Store the administrator-uploaded network image URL.
  const [networkImage, setNetworkImage] = useState("");

  // Get the selected plan from the available plans.
  const selectedPlan =
    plans.find((plan) => plan._id === selectedPlanId) ?? null;

  // Load available plans and network image from the public API.
  const loadPlans = useCallback(async () => {
    // Start the loading state and clear old errors.
    setLoading(true);
    setError("");

    try {
      // Request plans for the selected network and category.
      const response = await fetch(
        `/api/data-bundles/plans?network=${encodeURIComponent(network)}&productType=${encodeURIComponent(productType)}`,
        {
          method: "GET",
          cache: "no-store",
        }
      );

      // Parse the API response.
      const result = (await response.json()) as PlansResponse;

      // Display an API error if the request failed.
      if (!response.ok || !result.success) {
        throw new Error(
          result.error || "Unable to load available data bundles."
        );
      }

      // Update the network display name.
      setNetworkName(
        result.network?.name || NETWORK_BRANDING[network].name
      );

      // Load the administrator-uploaded network image.
      setNetworkImage(result.network?.logoUrl?.trim() || "");

      // Store the returned plans.
      const availablePlans = result.plans ?? [];
      setPlans(availablePlans);

      // Clear a previous selection if it is no longer available.
      setSelectedPlanId((current) =>
        availablePlans.some((plan) => plan._id === current)
          ? current
          : ""
      );
    } catch (err) {
      // Store a customer-friendly error message.
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load data bundles."
      );

      // Clear stale network image data if loading fails.
      setNetworkImage("");
    } finally {
      // Finish the loading state.
      setLoading(false);
    }
  }, [network, productType]);

  // Load plans after mounting and whenever the network or category changes.
  // Scheduling the call avoids synchronous state updates inside the effect.
  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadPlans();
    }, 0);

    // Cancel the scheduled request if the component unmounts.
    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [loadPlans]);

  // Validate a mobile number before payment.
  function isValidPhoneNumber(value: string): boolean {
    return /^\+?[0-9]{7,15}$/.test(value.trim());
  }

  // Initialize Paystack checkout for the selected bundle.
  async function handlePurchase() {
    // Clear any previous error.
    setError("");

    // Require a selected bundle.
    if (!selectedPlan) {
      setError("Please select a data bundle.");
      return;
    }

    // Validate the payer's mobile-money number.
    if (!isValidPhoneNumber(payerNumber)) {
      setError("Enter a valid mobile-money number for the payment.");
      return;
    }

    // Validate the recipient's phone number.
    if (!isValidPhoneNumber(beneficiaryNumber)) {
      setError("Enter a valid recipient phone number.");
      return;
    }

    // Start the payment process.
    setPaying(true);

    try {
      // Send the plan and both mobile numbers to the server.
      // The server retrieves the actual price from MongoDB.
      // No customer email or customer-submitted price is required.
      const response = await fetch("/api/data-bundles/payments", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          planId: selectedPlan._id,
          payerNumber: payerNumber.trim(),
          beneficiaryNumber: beneficiaryNumber.trim(),
        }),
      });

      // Parse the payment initialization response.
      const result = (await response.json()) as PaymentResponse;

      // Handle unsuccessful payment initialization.
      if (!response.ok || !result.authorizationUrl) {
        throw new Error(
          result.error || "Unable to initialize payment."
        );
      }

      // Redirect the customer to secure Paystack checkout.
      window.location.assign(result.authorizationUrl);
    } catch (err) {
      // Display a useful error message.
      setError(
        err instanceof Error
          ? err.message
          : "Payment could not be started. Please try again."
      );

      // Allow the customer to retry.
      setPaying(false);
    }
  }

  // Get the network's visual branding.
  const branding = NETWORK_BRANDING[network];

  // Render the purchase page.
  return (
    <main className="min-h-screen bg-gray-50 px-4 py-8 sm:py-12">
      <div className="mx-auto max-w-5xl">
        {/* Display the network heading and bundle category. */}
        <div
          className={`mb-8 rounded-2xl ${branding.light} p-6 sm:p-8`}
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="mb-2 text-sm font-semibold text-gray-600">
                SAMINOVATE DATA BUNDLES
              </p>

              <h1 className="text-3xl font-extrabold text-gray-900 sm:text-4xl">
                {networkName} {getProductTypeLabel(productType)}
              </h1>

              <p className="mt-2 text-sm text-gray-600">
                Choose your preferred bundle and buy securely.
              </p>
            </div>

            {/* Display the administrator-uploaded network image. */}
            <div className="relative flex h-24 w-32 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-gray-200 bg-white p-2 shadow-sm sm:h-28 sm:w-40">
              <SafeImage
                src={networkImage}
                alt={`${networkName} data bundle`}
                sizes="(max-width: 640px) 128px, 160px"
                fit="contain"
                className="p-2"
                fallback={
                  <div
                    className={`flex h-full w-full items-center justify-center rounded-lg ${branding.color} text-lg font-extrabold text-white`}
                  >
                    {network === "airteltigo" ? "AT" : network.toUpperCase()}
                  </div>
                }
              />
            </div>
          </div>
        </div>

        {/* Display available bundle plans. */}
        <section>
          <div className="mb-5 flex items-center justify-between gap-3">
            <h2 className="text-xl font-bold text-gray-900">
              Select Your Data Bundle
            </h2>

            {/* Allow customers to refresh available plans. */}
            <button
              type="button"
              onClick={() => void loadPlans()}
              disabled={loading}
              className="text-sm font-semibold text-green-700 hover:underline disabled:opacity-50"
            >
              Refresh plans
            </button>
          </div>

          {/* Display loading feedback. */}
          {loading && (
            <div className="rounded-xl border border-gray-200 bg-white p-10 text-center">
              <p className="font-medium text-gray-600">
                Loading available bundles...
              </p>
            </div>
          )}

          {/* Display API errors and retry option. */}
          {!loading && error && plans.length === 0 && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center">
              <p className="text-sm text-red-700">{error}</p>

              <button
                type="button"
                onClick={() => void loadPlans()}
                className="mt-4 rounded-lg bg-red-700 px-5 py-2 text-sm font-semibold text-white hover:bg-red-800"
              >
                Try Again
              </button>
            </div>
          )}

          {/* Display an empty state when no plans exist. */}
          {!loading && !error && plans.length === 0 && (
            <div className="rounded-xl border border-gray-200 bg-white p-10 text-center">
              <h3 className="font-bold text-gray-900">
                No bundles available
              </h3>

              <p className="mt-2 text-sm text-gray-500">
                There are currently no available plans in this category.
                Please check again later.
              </p>
            </div>
          )}

          {/* Display the available plans as selectable cards. */}
          {!loading && plans.length > 0 && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {plans.map((plan) => {
                // Check whether this plan is currently selected.
                const isSelected = selectedPlanId === plan._id;

                return (
                  <button
                    key={plan._id}
                    type="button"
                    onClick={() => {
                      setSelectedPlanId(plan._id);
                      setError("");
                    }}
                    aria-pressed={isSelected}
                    className={`rounded-xl border-2 p-4 text-left transition ${
                      isSelected
                        ? "border-green-600 bg-green-50 shadow-sm"
                        : "border-gray-200 bg-white hover:border-green-300"
                    }`}
                  >
                    {/* Display the bundle size. */}
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-lg font-extrabold text-gray-900">
                        {plan.sizeLabel}
                      </span>
                    </div>

                    {/* Display the bundle price. */}
                    <p className="mt-3 text-xl font-extrabold text-green-700">
                      {formatPrice(plan.price)}
                    </p>

                    {/* Display the network name. */}
                    <p className="mt-1 text-xs text-gray-500">
                      {networkName} data
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Display the guest customer details and payment form. */}
        <section className="mt-10 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-7">
          <h2 className="text-xl font-bold text-gray-900">
            Complete Your Purchase
          </h2>

          <p className="mt-2 text-sm text-gray-500">
            No account or sign-in is required. Enter the mobile-money
            number making payment and the number that should receive
            the bundle.
          </p>

          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            {/* Collect the payer's mobile-money number. */}
            <div>
              <label
                htmlFor="payerNumber"
                className="mb-2 block text-sm font-semibold text-gray-700"
              >
                Payer&apos;s Mobile Money Number
              </label>

              <input
                id="payerNumber"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="e.g. 0241234567"
                value={payerNumber}
                onChange={(event) => setPayerNumber(event.target.value)}
                maxLength={16}
                className={inputClass}
                required
              />

              <p className="mt-1 text-xs text-gray-500">
                Enter the mobile-money number of the person making payment.
              </p>
            </div>

            {/* Collect the number that should receive the data bundle. */}
            <div>
              <label
                htmlFor="beneficiaryNumber"
                className="mb-2 block text-sm font-semibold text-gray-700"
              >
                Recipient Phone Number
              </label>

              <input
                id="beneficiaryNumber"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="e.g. 0551234567"
                value={beneficiaryNumber}
                onChange={(event) =>
                  setBeneficiaryNumber(event.target.value)
                }
                maxLength={16}
                className={inputClass}
                required
              />

              <p className="mt-1 text-xs text-gray-500">
                Enter the mobile number that should receive the bundle.
                It can be your number or someone else&apos;s.
              </p>
            </div>
          </div>

          {/* Display the selected bundle summary and price. */}
          {selectedPlan && (
            <div className="mt-6 rounded-xl border border-green-100 bg-green-50 p-4">
              <div className="flex justify-between gap-4 text-sm">
                <span className="text-gray-600">Selected Bundle</span>

                <span className="font-semibold text-gray-900">
                  {selectedPlan.sizeLabel}
                </span>
              </div>

              <div className="mt-3 flex justify-between gap-4">
                <span className="text-sm text-gray-600">
                  Total Amount
                </span>

                <span className="text-xl font-extrabold text-green-700">
                  {formatPrice(selectedPlan.price)}
                </span>
              </div>
            </div>
          )}

          {/* Display purchase validation errors. */}
          {error && plans.length > 0 && (
            <div
              role="alert"
              className="mt-5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          {/* Start the secure Paystack checkout. */}
          <button
            type="button"
            onClick={() => void handlePurchase()}
            disabled={loading || paying || !selectedPlan}
            className="mt-6 w-full rounded-lg bg-green-700 px-6 py-4 font-bold text-white transition hover:bg-green-800 disabled:cursor-not-allowed disabled:bg-gray-400"
          >
            {paying
              ? "Redirecting to Payment..."
              : selectedPlan
                ? `Pay ${formatPrice(selectedPlan.price)}`
                : "Select a Bundle to Continue"}
          </button>

          {/* Explain the payment provider and guest checkout. */}
          <p className="mt-3 text-center text-xs text-gray-500">
            Secure payment powered by Paystack. No account or email required.
          </p>
        </section>

        {/* Provide navigation back to the main storefront. */}
        <div className="mt-8 text-center">
          <Link
            href="/"
            className="text-sm font-semibold text-green-700 hover:underline"
          >
            {"\u2190"} Back to Store
          </Link>
        </div>
      </div>
    </main>
  );
}