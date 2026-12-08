"use client";

// Import React hooks for loading orders and managing component state.
import { useCallback, useEffect, useState } from "react";

// Define supported Data Bundle networks.
type NetworkKey = "mtn" | "telecel" | "airteltigo";

// Define supported AirtelTigo product categories.
type ProductType = "standard" | "ishare" | "bigtime";

// Define the supported payment statuses.
type PaymentStatus = "pending" | "paid" | "failed";

// Define the supported fulfilment statuses.
type OrderStatus =
  | "pending"
  | "processing"
  | "delivered"
  | "cancelled"
  | "failed";

// Describe an order status history entry.
type StatusHistoryEntry = {
  status: string;
  changedAt: string;
  note?: string;
};

// Describe a Data Bundle order returned by the administrator API.
type DataBundleOrder = {
  _id: string;
  customerName?: string;
  payerNumber?: string;
  network: NetworkKey;
  productType: ProductType;
  sizeLabel: string;
  sizeMB: number;
  unitPrice: number;
  beneficiaryNumber: string;
  total: number;
  currency: string;
  paymentReference: string;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  inventoryReviewRequired: boolean;
  statusHistory: StatusHistoryEntry[];
  paidAt?: string | null;
  createdAt: string;
  updatedAt: string;
};

// Describe the administrator orders API response.
type OrdersApiResponse = {
  success: boolean;
  orders?: DataBundleOrder[];
  order?: {
    _id: string;
    orderStatus: OrderStatus;
    paymentStatus: PaymentStatus;
  };
  message?: string;
};

// Define the optional status filter.
type StatusFilter = "all" | PaymentStatus | OrderStatus;

// Convert network and product category into a readable label.
function getNetworkLabel(
  network: NetworkKey,
  productType: ProductType
): string {
  // Distinguish AirtelTigo iShare plans.
  if (network === "airteltigo" && productType === "ishare") {
    return "AirtelTigo iShare";
  }

  // Distinguish AirtelTigo BigTime plans.
  if (network === "airteltigo" && productType === "bigtime") {
    return "AirtelTigo BigTime";
  }

  // Return the standard network names.
  if (network === "mtn") return "MTN";
  if (network === "telecel") return "Telecel";

  return "AirtelTigo";
}

// Format an amount as Ghana cedis.
function formatMoney(amount: number): string {
  return `GHS ${amount.toFixed(2)}`;
}

// Format an order date for the administrator.
function formatDate(date: string): string {
  const parsedDate = new Date(date);

  // Handle missing or invalid dates safely.
  if (Number.isNaN(parsedDate.getTime())) {
    return "Date unavailable";
  }

  // Display the date and time in Ghana's locale.
  return parsedDate.toLocaleString("en-GH", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

// Convert status identifiers into readable labels.
function formatStatus(status: string): string {
  return status.charAt(0).toUpperCase() + status.slice(1);
}

// Provide consistent status badge styling.
function getStatusClass(status: string): string {
  switch (status) {
    case "paid":
    case "delivered":
      return "bg-green-100 text-green-800";

    case "processing":
      return "bg-blue-100 text-blue-800";

    case "pending":
      return "bg-yellow-100 text-yellow-800";

    case "failed":
    case "cancelled":
      return "bg-red-100 text-red-800";

    default:
      return "bg-gray-100 text-gray-700";
  }
}

// Define the permitted next fulfilment statuses.
function getNextStatuses(order: DataBundleOrder): OrderStatus[] {
  // Never allow fulfilment changes before payment confirmation.
  if (order.paymentStatus !== "paid") {
    return [];
  }

  // Define the permitted status transitions.
  const transitions: Record<OrderStatus, OrderStatus[]> = {
    pending: ["processing", "cancelled", "failed"],
    processing: ["delivered", "cancelled", "failed"],
    delivered: [],
    cancelled: [],
    failed: [],
  };

  return transitions[order.orderStatus] || [];
}

// Main administrator Data Bundle orders dashboard.
export default function AdminDataBundleOrders() {
  // Store the orders returned by the administrator API.
  const [orders, setOrders] = useState<DataBundleOrder[]>([]);

  // Track the initial and refresh loading state.
  const [loading, setLoading] = useState(true);

  // Track the order currently being updated.
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  // Track the selected order status filter.
  const [filter, setFilter] = useState<StatusFilter>("all");

  // Store success and error messages.
  const [message, setMessage] = useState("");

  // Track the message type for appropriate styling.
  const [messageType, setMessageType] = useState<"success" | "error">(
    "success"
  );

  // Retrieve orders from the protected administrator API.
  const loadOrders = useCallback(async () => {
    try {
      // Start loading and clear any previous message.
      setLoading(true);
      setMessage("");

      // Request the latest orders without using cached responses.
      const response = await fetch("/api/admin/data-bundles/orders", {
        method: "GET",
        cache: "no-store",
      });

      // Read the administrator API response.
      const data = (await response.json()) as OrdersApiResponse;

      // Handle authentication, server, and request errors.
      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to load Data Bundle orders.");
      }

      // Save the returned orders.
      setOrders(data.orders || []);
    } catch (error) {
      // Display an understandable error message.
      setMessage(
        error instanceof Error
          ? error.message
          : "An unexpected error occurred while loading orders."
      );

      setMessageType("error");
    } finally {
      // Always stop the loading indicator.
      setLoading(false);
    }
  }, []);

  // Load orders after the component has mounted.
  // Scheduling the call avoids synchronous state updates inside the effect.
  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadOrders();
    }, 0);

    // Cancel the scheduled request if the component unmounts.
    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [loadOrders]);

  // Update the fulfilment status of a selected order.
  async function updateOrderStatus(
    order: DataBundleOrder,
    nextStatus: OrderStatus
  ) {
    // Prevent duplicate updates.
    if (updatingId) return;

    // Require a delivery note before confirming successful fulfilment.
    let deliveryNote = "";

    if (nextStatus === "delivered") {
      const enteredNote = window.prompt(
        `Confirm that you have purchased and sent the ${order.network} data bundle to ${order.beneficiaryNumber}.\n\nEnter the delivery confirmation note (maximum 300 characters):`
      );

      if (enteredNote === null) return;

      deliveryNote = enteredNote.trim();

      if (!deliveryNote) {
        setMessage("A delivery confirmation note is required.");
        setMessageType("error");
        return;
      }

      if (deliveryNote.length > 300) {
        setMessage("The delivery note must not exceed 300 characters.");
        setMessageType("error");
        return;
      }
    }

    // Confirm the administrator's requested action.
    const confirmed = window.confirm(
      `Change order ${order.paymentReference} from ${order.orderStatus} to ${nextStatus}?`
    );

    if (!confirmed) return;

    try {
      // Mark this order as currently being updated.
      setUpdatingId(order._id);
      setMessage("");

      // Send the requested status change to the protected API.
      const response = await fetch("/api/admin/data-bundles/orders", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          orderId: order._id,
          orderStatus: nextStatus,
          note: deliveryNote,
        }),
      });

      // Read the update response.
      const data = (await response.json()) as OrdersApiResponse;

      // Handle any API validation or server error.
      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to update the order.");
      }

      // Display the successful status update.
      setMessage(
        `Order ${order.paymentReference} updated to ${formatStatus(nextStatus)}.`
      );

      setMessageType("success");

      // Reload orders to display the saved database values.
      await loadOrders();
    } catch (error) {
      // Display any update failure.
      setMessage(
        error instanceof Error
          ? error.message
          : "An unexpected error occurred while updating the order."
      );

      setMessageType("error");
    } finally {
      // Allow another order to be updated.
      setUpdatingId(null);
    }
  }

  // Calculate the total number of paid orders.
  const paidOrders = orders.filter(
    (order) => order.paymentStatus === "paid"
  ).length;

  // Calculate the number of orders awaiting fulfilment.
  const pendingOrders = orders.filter(
    (order) =>
      order.paymentStatus === "paid" &&
      ["pending", "processing"].includes(order.orderStatus)
  ).length;

  // Calculate completed orders.
  const deliveredOrders = orders.filter(
    (order) => order.orderStatus === "delivered"
  ).length;

  // Calculate the total value of confirmed payments.
  const paidRevenue = orders
    .filter((order) => order.paymentStatus === "paid")
    .reduce((total, order) => total + order.total, 0);

  // Apply the selected status filter.
  const filteredOrders = orders.filter((order) => {
    if (filter === "all") return true;

    return (
      order.paymentStatus === filter ||
      order.orderStatus === filter
    );
  });

  // Display the loading state while orders are retrieved.
  if (loading && orders.length === 0) {
    return (
      <section className="rounded-xl border border-gray-200 bg-white p-6">
        <p className="text-sm text-gray-600">
          Loading Data Bundle orders...
        </p>
      </section>
    );
  }

  // Render the complete orders dashboard.
  return (
    <div className="space-y-6">
      {/* Display the dashboard heading and navigation. */}
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Data Bundle Orders
          </h1>

          <p className="mt-2 text-sm text-gray-600">
            View customer purchases, confirm payments and manage fulfilment.
          </p>
        </div>

        {/* Refresh the order list from MongoDB. */}
        <button
          type="button"
          onClick={() => void loadOrders()}
          disabled={loading || updatingId !== null}
          className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
        >
          {loading ? "Refreshing..." : "Refresh Orders"}
        </button>
      </section>

      {/* Display administrator success and error messages. */}
      {message && (
        <div
          role="status"
          className={`rounded-lg border p-3 text-sm ${
            messageType === "success"
              ? "border-green-200 bg-green-50 text-green-800"
              : "border-red-200 bg-red-50 text-red-800"
          }`}
        >
          {message}
        </div>
      )}

      {/* Display order summary statistics. */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-gray-500">Paid Orders</p>
          <p className="mt-2 text-2xl font-bold text-gray-900">
            {paidOrders}
          </p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-gray-500">Awaiting Fulfilment</p>
          <p className="mt-2 text-2xl font-bold text-gray-900">
            {pendingOrders}
          </p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-gray-500">Delivered Orders</p>
          <p className="mt-2 text-2xl font-bold text-gray-900">
            {deliveredOrders}
          </p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-gray-500">Confirmed Revenue</p>
          <p className="mt-2 text-2xl font-bold text-gray-900">
            {formatMoney(paidRevenue)}
          </p>
        </div>
      </section>

      {/* Display the order table and status filter. */}
      <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">
              Customer Orders
            </h2>

            <p className="mt-1 text-sm text-gray-500">
              Showing {filteredOrders.length} of {orders.length} recent orders.
            </p>
          </div>

          {/* Allow administrators to filter orders by payment or fulfilment status. */}
          <select
            value={filter}
            onChange={(event) =>
              setFilter(event.target.value as StatusFilter)
            }
            className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800"
          >
            <option value="all">All Orders</option>
            <option value="pending">Pending</option>
            <option value="paid">Paid</option>
            <option value="processing">Processing</option>
            <option value="delivered">Delivered</option>
            <option value="cancelled">Cancelled</option>
            <option value="failed">Failed</option>
          </select>
        </div>

        {/* Display a helpful message when there are no matching orders. */}
        {filteredOrders.length === 0 ? (
          <div className="rounded-lg border border-dashed border-gray-300 p-8 text-center">
            <p className="font-semibold text-gray-800">
              No Data Bundle orders found.
            </p>

            <p className="mt-1 text-sm text-gray-500">
              New customer purchases will appear here after checkout.
            </p>
          </div>
        ) : (
          /* Display customer orders in a horizontally scrollable table. */
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1350px] text-left text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-xs uppercase tracking-wide text-gray-500">
                  <th className="px-3 py-3">Customer</th>
                  <th className="px-3 py-3">Network</th>
                  <th className="px-3 py-3">Bundle</th>
                  <th className="px-3 py-3">Payer</th>
                  <th className="px-3 py-3">Recipient</th>
                  <th className="px-3 py-3">Amount</th>
                  <th className="px-3 py-3">Payment</th>
                  <th className="px-3 py-3">Fulfilment</th>
                  <th className="px-3 py-3">Order Date</th>
                  <th className="px-3 py-3">Actions</th>
                </tr>
              </thead>

              <tbody>
                {filteredOrders.map((order) => {
                  // Determine which status transitions are permitted.
                  const nextStatuses = getNextStatuses(order);

                  return (
                    <tr
                      key={order._id}
                      className="border-b border-gray-100 align-top last:border-0"
                    >
                      {/* Display the customer name and payment reference. */}
                      <td className="px-3 py-4">
                        {order.customerName ? (
                          <p className="font-semibold text-gray-900">
                            {order.customerName}
                          </p>
                        ) : (
                          <p className="text-gray-600">Guest checkout</p>
                        )}

                        <p className="mt-2 text-xs text-gray-400">
                          Ref: {order.paymentReference}
                        </p>
                      </td>

                      {/* Display the customer's selected network prominently. */}
                      <td className="px-3 py-4">
                        <span className="inline-block rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 font-bold text-blue-800">
                          {getNetworkLabel(order.network, order.productType)}
                        </span>
                      </td>

                      {/* Display the purchased bundle size separately. */}
                      <td className="px-3 py-4">
                        <p className="font-semibold text-gray-900">
                          {order.sizeLabel}
                        </p>

                        <p className="text-xs text-gray-500">
                          {order.sizeMB.toLocaleString()} MB
                        </p>
                      </td>

                      {/* Display the mobile-money number of the payer. */}
                      <td className="px-3 py-4 font-medium text-gray-800">
                        {order.payerNumber || "Not recorded"}
                      </td>

                      {/* Display the phone number receiving the data. */}
                      <td className="px-3 py-4 font-medium text-gray-800">
                        {order.beneficiaryNumber}
                      </td>

                      {/* Display the amount paid or awaiting payment. */}
                      <td className="px-3 py-4 font-semibold text-gray-900">
                        {formatMoney(order.total)}
                      </td>

                      {/* Display the independently tracked payment status. */}
                      <td className="px-3 py-4">
                        <span
                          className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${getStatusClass(order.paymentStatus)}`}
                        >
                          {formatStatus(order.paymentStatus)}
                        </span>
                      </td>

                      {/* Display the current fulfilment status. */}
                      <td className="px-3 py-4">
                        <span
                          className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${getStatusClass(order.orderStatus)}`}
                        >
                          {formatStatus(order.orderStatus)}
                        </span>

                        {/* Highlight orders that need inventory review. */}
                        {order.inventoryReviewRequired && (
                          <p className="mt-2 max-w-[190px] text-xs font-semibold text-red-700">
                            Inventory review required. Confirm plan availability before sending.
                          </p>
                        )}
                      </td>

                      {/* Display when the order was created. */}
                      <td className="px-3 py-4 text-gray-600">
                        {formatDate(order.createdAt)}
                      </td>

                      {/* Allow only permitted fulfilment status transitions. */}
                      <td className="px-3 py-4">
                        {nextStatuses.length > 0 ? (
                          <div className="flex flex-col items-start gap-2">
                            {nextStatuses.map((status) => (
                              <button
                                key={status}
                                type="button"
                                disabled={updatingId !== null}
                                onClick={() =>
                                  void updateOrderStatus(order, status)
                                }
                                className="font-semibold text-orange-700 hover:underline disabled:opacity-50"
                              >
                                {updatingId === order._id
                                  ? "Updating..."
                                  : `Mark ${formatStatus(status)}`}
                              </button>
                            ))}
                          </div>
                        ) : (
                          <span className="text-xs text-gray-400">
                            No further actions
                          </span>
                        )}
                                              <details className="mt-3 text-xs">
                          <summary className="cursor-pointer font-semibold text-gray-600 hover:text-orange-700">
                            Status history ({order.statusHistory?.length ?? 0})
                          </summary>

                          <div className="mt-3 space-y-3 border-l-2 border-gray-200 pl-3">
                            {order.statusHistory?.length ? (
                              order.statusHistory.map((entry, index) => (
                                <div key={`${order._id}-history-${index}`}>
                                  <p className="font-semibold capitalize text-gray-800">
                                    {formatStatus(entry.status)}
                                  </p>
                                  <p className="mt-1 text-gray-500">
                                    {formatDate(entry.changedAt)}
                                  </p>
                                  {entry.note && (
                                    <p className="mt-1 whitespace-pre-wrap text-gray-700">
                                      {entry.note}
                                    </p>
                                  )}
                                </div>
                              ))
                            ) : (
                              <p className="text-gray-500">
                                No status changes recorded yet.
                              </p>
                            )}
                          </div>
                        </details>
</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Explain the payment and fulfilment status separation. */}
      <section className="rounded-lg border border-blue-200 bg-blue-50 p-4">
        <p className="text-sm font-semibold text-blue-900">
          Important order management information
        </p>

        <p className="mt-1 text-sm text-blue-800">
          Only Paystack-confirmed payments can be processed. Payment status
          is updated by the payment webhook, while administrators manage
          fulfilment status separately. Data bundles are purchased and sent
          manually after payment confirmation.
        </p>
      </section>
    </div>
  );
}