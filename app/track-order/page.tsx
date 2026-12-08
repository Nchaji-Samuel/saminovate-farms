"use client";

import { useState, type FormEvent } from "react";

type TrackingEvent = {
  type: string;
  status: string | null;
  location: string | null;
  note: string | null;
  updatedAt: string;
};

type TrackedOrder = {
  paymentReference: string;
  orderStatus: string;
  items: {
    name: string;
    quantity: number;
  }[];
  deliveryRegion: string;
  deliveryDistrict: string;
  trackingLocation: string;
  estimatedDeliveryAt: string | null;
  trackingHistory: TrackingEvent[];
  createdAt: string;
};

function formatDate(value: string | null | undefined): string {
  if (!value) return "Not yet provided";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Not available";
  }

  return new Intl.DateTimeFormat("en-GH", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function statusLabel(status: string): string {
  const labels: Record<string, string> = {
    pending: "Pending",
    processing: "Processing",
    shipped: "Shipped",
    delivered: "Delivered",
    cancelled: "Cancelled",
  };

  return labels[status] ?? status;
}

export default function TrackOrderPage() {
  const [paymentReference, setPaymentReference] = useState("");
  const [phone, setPhone] = useState("");
  const [orders, setOrders] = useState<TrackedOrder[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setLoading(true);
    setError("");
    setOrders([]);

    try {
      const response = await fetch("/api/orders/track", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          paymentReference: paymentReference.trim(),
          phone: phone.trim(),
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success || !Array.isArray(result.orders)) {
        setError(
          result.message ||
            "We could not retrieve your order. Check your details and try again."
        );
        return;
      }

      setOrders(result.orders as TrackedOrder[]);
    } catch {
      setError("A connection error occurred. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-10 text-gray-900 sm:py-16">
      <div className="mx-auto max-w-3xl">
        <div className="mb-8 text-center">
          <p className="mb-2 text-sm font-semibold uppercase tracking-wider text-green-700">
            SAMINOVATE Farms
          </p>

          <h1 className="text-3xl font-bold sm:text-4xl">
            Track your order
          </h1>

          <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-gray-600 sm:text-base">
            Enter the phone number used at checkout and the payment reference
            from your receipt to check your paid physical order.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-7"
        >
          <div className="space-y-5">
            <div>
              <label
                htmlFor="paymentReference"
                className="mb-2 block text-sm font-semibold"
              >
                Payment reference
              </label>

              <input
                id="paymentReference"
                type="text"
                autoComplete="off"
                required
                maxLength={100}
                value={paymentReference}
                onChange={(event) =>
                  setPaymentReference(event.target.value)
                }
                placeholder="Enter your SF payment reference"
                className="w-full rounded-lg border border-gray-300 px-4 py-3 text-sm outline-none transition focus:border-green-700 focus:ring-2 focus:ring-green-100"
              />
            </div>

            <div>
              <label
                htmlFor="phone"
                className="mb-2 block text-sm font-semibold"
              >
                Phone number used for the order
              </label>

              <input
                id="phone"
                type="tel"
                autoComplete="tel"
                required
                maxLength={20}
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                placeholder="e.g. 0241234567"
                className="w-full rounded-lg border border-gray-300 px-4 py-3 text-sm outline-none transition focus:border-green-700 focus:ring-2 focus:ring-green-100"
              />

              <p className="mt-2 text-xs text-gray-500">
                You can enter your number with or without the Ghana country code.
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-green-700 px-5 py-3 font-semibold text-white transition hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? "Checking order..." : "Track order"}
            </button>
          </div>
        </form>

        {orders.map((order) => (
          <section
            key={order.paymentReference}
            aria-live="polite"
            className="mt-7 space-y-5 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-7"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-gray-100 pb-5">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
                  Order reference
                </p>
                <p className="mt-1 break-all font-semibold">
                  {order.paymentReference}
                </p>
              </div>

              <span className="rounded-full bg-green-50 px-3 py-1.5 text-sm font-semibold text-green-800">
                {statusLabel(order.orderStatus)}
              </span>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <p className="text-sm text-gray-500">Delivery destination</p>
                <p className="mt-1 font-semibold">
                  {order.deliveryDistrict
                    ? `${order.deliveryDistrict}, ${order.deliveryRegion}`
                    : order.deliveryRegion}
                </p>
              </div>

              <div>
                <p className="text-sm text-gray-500">Current delivery location</p>
                <p className="mt-1 font-semibold">
                  {order.trackingLocation || "Awaiting delivery update"}
                </p>
              </div>

              <div>
                <p className="text-sm text-gray-500">Estimated delivery</p>
                <p className="mt-1 font-semibold">
                  {order.estimatedDeliveryAt
                    ? formatDate(order.estimatedDeliveryAt)
                    : "Not yet provided"}
                </p>
              </div>

              <div>
                <p className="text-sm text-gray-500">Order placed</p>
                <p className="mt-1 font-semibold">
                  {formatDate(order.createdAt)}
                </p>
              </div>
            </div>

            <div className="border-t border-gray-100 pt-5">
              <h2 className="font-bold">Items in your order</h2>

              <ul className="mt-3 space-y-2">
                {order.items.map((item, index) => (
                  <li
                    key={`${item.name}-${index}`}
                    className="flex justify-between gap-4 text-sm"
                  >
                    <span>{item.name}</span>
                    <span className="shrink-0 font-medium">
                      Qty: {item.quantity}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="border-t border-gray-100 pt-5">
              <h2 className="font-bold">Delivery updates</h2>

              {order.trackingHistory.length > 0 ? (
                <ol className="mt-4 space-y-4">
                  {order.trackingHistory.map((event, index) => (
                    <li
                      key={`${event.updatedAt}-${index}`}
                      className="relative border-l-2 border-green-200 pb-2 pl-4 last:border-transparent"
                    >
                      <span className="absolute -left-[5px] top-1 h-2 w-2 rounded-full bg-green-700" />

                      <p className="text-sm font-semibold">
                        {event.location ||
                          (event.status
                            ? statusLabel(event.status)
                            : "Order update")}
                      </p>

                      {event.note && (
                        <p className="mt-1 text-sm text-gray-600">
                          {event.note}
                        </p>
                      )}

                      <p className="mt-1 text-xs text-gray-500">
                        {formatDate(event.updatedAt)}
                      </p>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="mt-3 text-sm text-gray-500">
                  No delivery updates have been added yet. Please check again
                  later.
                </p>
              )}
            </div>
          </section>
        ))}

        <p className="mt-6 text-center text-xs leading-5 text-gray-500">
          Tracking is available for paid physical product orders only. For help
          with an order, please contact SAMINOVATE Farms customer support.
        </p>
      </div>
    </main>
  );
}
