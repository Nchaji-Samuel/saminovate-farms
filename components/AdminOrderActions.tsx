
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Props = {
  orderId: string;
  orderStatus: string;
  paymentStatus: string;
  inventoryDeducted: boolean;
  inventoryReviewRequired: boolean;
};

export default function AdminOrderActions({
  orderId,
  orderStatus,
  paymentStatus,
  inventoryDeducted,
  inventoryReviewRequired,
}: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const needsInventoryReview =
    inventoryReviewRequired ||
    (paymentStatus === "paid" && !inventoryDeducted);

  let nextStatus = "";
  let buttonLabel = "";
  let confirmationMessage = "";

  if (needsInventoryReview) {
    // A paid order without deducted inventory must never
    // be approved through the normal order workflow.
  } else if (
    orderStatus === "pending" &&
    paymentStatus === "paid" &&
    inventoryDeducted
  ) {
    nextStatus = "processing";
    buttonLabel = "Approve order";
    confirmationMessage =
      "Are you sure you want to approve this paid order?";
  } else if (
    orderStatus === "pending" &&
    paymentStatus !== "paid" &&
    !inventoryDeducted
  ) {
    nextStatus = "cancelled";
    buttonLabel = "Cancel order";
    confirmationMessage =
      "Are you sure you want to cancel this order?";
  } else if (
    orderStatus === "processing" &&
    paymentStatus === "paid" &&
    inventoryDeducted
  ) {
    nextStatus = "shipped";
    buttonLabel = "Mark as shipped";
    confirmationMessage =
      "Confirm that this order has been dispatched?";
  } else if (
    orderStatus === "shipped" &&
    paymentStatus === "paid" &&
    inventoryDeducted
  ) {
    nextStatus = "delivered";
    buttonLabel = "Mark as delivered";
    confirmationMessage =
      "Confirm that the customer has received this order?";
  }

  async function updateStatus() {
    if (!nextStatus || loading) return;

    const confirmed = window.confirm(confirmationMessage);

    if (!confirmed) return;

    setLoading(true);
    setMessage("");

    try {
      const response = await fetch(
        "/api/admin/orders/update",
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            orderId,
            orderStatus: nextStatus,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        setMessage(
          data.message || "Unable to update order."
        );
        return;
      }

      setMessage("Order updated successfully.");
      router.refresh();
    } catch {
      setMessage("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (needsInventoryReview) {
    return (
      <div className="space-y-2">
        <span className="font-semibold text-amber-700">
          Review required
        </span>
        <p className="text-xs text-gray-600">
          Payment received. Check stock and resolve this order.
        </p>
      </div>
    );
  }

  if (!nextStatus) {
    return (
      <span className="text-gray-500">
        No action available
      </span>
    );
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={updateStatus}
        disabled={loading}
        className="rounded-lg bg-green-700 px-3 py-2 text-xs font-semibold text-white hover:bg-green-800 disabled:opacity-50"
      >
        {loading ? "Updating..." : buttonLabel}
      </button>

      {message && (
        <p role="status" className="text-xs text-gray-600">
          {message}
        </p>
      )}
    </div>
  );
}
