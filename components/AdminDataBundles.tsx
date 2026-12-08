
"use client";

// Import React hooks used for component state and loading data.
import { useCallback, useEffect, useState } from "react";

// Define the supported mobile network identifiers.
type NetworkKey = "mtn" | "telecel" | "airteltigo";

// Define the supported data bundle categories.
type ProductType = "standard" | "ishare" | "bigtime";

// Describe the network settings returned by the administrator API.
type NetworkSetting = {
  _id: NetworkKey;
  displayName: string;
  enabled: boolean;
  logoUrl: string;
};

// Describe a data plan returned by the administrator API.
type DataPlan = {
  _id: string;
  network: NetworkKey;
  productType: ProductType;
  sizeLabel: string;
  sizeMB: number;
  price: number;
  available: boolean;
  stock?: number | null;
  enabled: boolean;
};

// Describe the complete API response.
type ApiResponse = {
  success: boolean;
  networks?: NetworkSetting[];
  plans?: DataPlan[];
  message?: string;
};

// Keep the supported network list in one place.
const NETWORKS: { key: NetworkKey; label: string }[] = [
  { key: "mtn", label: "MTN" },
  { key: "telecel", label: "Telecel" },
  { key: "airteltigo", label: "AirtelTigo" },
];

// Reusable styling for form fields.
const inputClass =
  "w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 outline-none transition focus:border-orange-500 focus:ring-2 focus:ring-orange-100";

// Convert a network and product category into a customer-friendly name.
function getPlanNetworkName(
  network: NetworkKey,
  productType: ProductType
): string {
  // Give AirtelTigo its separate product names.
  if (network === "airteltigo" && productType === "ishare") {
    return "AirtelTigo iShare";
  }

  if (network === "airteltigo" && productType === "bigtime") {
    return "AirtelTigo BigTime";
  }

  // Preserve the standard name for MTN, Telecel, and legacy records.
  return NETWORKS.find((item) => item.key === network)?.label || network;
}

// Main administrator component.
export default function AdminDataBundles() {
  // Store the network settings retrieved from the database.
  const [networks, setNetworks] = useState<NetworkSetting[]>([]);

  // Store all data plans retrieved from the database.
  const [plans, setPlans] = useState<DataPlan[]>([]);

  // Track the network selected in the plan form.
  const [selectedNetwork, setSelectedNetwork] =
    useState<NetworkKey>("mtn");

  // Track the AirtelTigo product category.
  const [productType, setProductType] =
    useState<ProductType>("standard");

  // Store the bundle size label entered by the administrator.
  const [sizeLabel, setSizeLabel] = useState("");

  // Store the numeric bundle size in MB.
  const [sizeMB, setSizeMB] = useState("");

  // Store the selling price entered by the administrator.
  const [price, setPrice] = useState("");

  // Store optional stock information.
  // Leave this empty when stock is not being tracked.
  const [stock, setStock] = useState("");

  // Track the plan currently being edited.
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);

  // Track loading state while retrieving information.
  const [loading, setLoading] = useState(true);

  // Track saving state to prevent duplicate submissions.
  const [saving, setSaving] = useState(false);

  // Display success or error messages to the administrator.
  const [message, setMessage] = useState("");

  // Display the type of message.
  const [messageType, setMessageType] = useState<"success" | "error">(
    "success"
  );

  // Retrieve network settings and data plans from the administrator API.
  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setMessage("");

      const response = await fetch("/api/admin/data-bundles", {
        method: "GET",
        cache: "no-store",
      });

      const data = (await response.json()) as ApiResponse;

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to load Data Bundles.");
      }

      // Store the network settings and saved plans.
      setNetworks(data.networks || []);
      setPlans(data.plans || []);
    } catch (error) {
      // Display any error returned by the API.
      setMessage(
        error instanceof Error
          ? error.message
          : "An unexpected error occurred while loading data."
      );
      setMessageType("error");
    } finally {
      // Always stop the loading indicator.
      setLoading(false);
    }
  }, []);

  // Load the initial data after the component has mounted.
  // Scheduling the call avoids synchronous state updates inside the effect.
  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadData();
    }, 0);

    // Cancel the scheduled request if the component unmounts.
    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [loadData]);

  // Display a message to the administrator.
  function showMessage(text: string, type: "success" | "error") {
    setMessage(text);
    setMessageType(type);
  }

  // Reset the plan form after saving or cancelling an edit.
  function resetPlanForm() {
    setEditingPlanId(null);
    setSelectedNetwork("mtn");
    setProductType("standard");
    setSizeLabel("");
    setSizeMB("");
    setPrice("");
    setStock("");
  }

  // Handle a change in the selected mobile network.
  function handleNetworkChange(network: NetworkKey) {
    setSelectedNetwork(network);

    // MTN and Telecel use the standard category.
    // New AirtelTigo plans default to iShare.
    setProductType(network === "airteltigo" ? "ishare" : "standard");
  }

  // Add a new plan or update an existing plan.
  async function savePlan(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    // Validate the values before sending them to the server.
    const numericSize = Number(sizeMB);
    const numericPrice = Number(price);
    const numericStock = stock.trim() === "" ? null : Number(stock);

    if (
      !sizeLabel.trim() ||
      !Number.isFinite(numericSize) ||
      !Number.isInteger(numericSize) ||
      numericSize <= 0 ||
      !Number.isFinite(numericPrice) ||
      numericPrice <= 0 ||
      Math.round(numericPrice * 100) !== numericPrice * 100 ||
      (numericStock !== null &&
        (!Number.isInteger(numericStock) ||
          !Number.isFinite(numericStock) ||
          numericStock < 0))
    ) {
      showMessage("Please enter valid plan details.", "error");
      return;
    }

    try {
      setSaving(true);
      setMessage("");

      // Prepare the plan information for the administrator API.
      // The API requires type="plan" when updating an existing plan.
      const payload = editingPlanId
        ? {
            type: "plan",
            id: editingPlanId,
            productType,
            sizeLabel: sizeLabel.trim(),
            sizeMB: numericSize,
            price: numericPrice,
            stock: numericStock,
          }
        : {
            network: selectedNetwork,
            productType,
            sizeLabel: sizeLabel.trim(),
            sizeMB: numericSize,
            price: numericPrice,
            stock: numericStock,
          };

      // Use POST for new plans and PATCH for existing plans.
      const response = await fetch("/api/admin/data-bundles", {
        method: editingPlanId ? "PATCH" : "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const data = (await response.json()) as ApiResponse;

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to save the data plan.");
      }

      // Show the appropriate success message.
      showMessage(
        editingPlanId
          ? "Data plan updated successfully."
          : "Data plan created successfully.",
        "success"
      );

      // Clear the form after a successful save.
      resetPlanForm();

      // Refresh the displayed plans using the database response.
      await loadData();
    } catch (error) {
      // Display any API or network error.
      showMessage(
        error instanceof Error
          ? error.message
          : "An unexpected error occurred while saving the plan.",
        "error"
      );
    } finally {
      // Re-enable the form after saving.
      setSaving(false);
    }
  }

  // Load an existing plan into the form for editing.
  function editPlan(plan: DataPlan) {
    setEditingPlanId(plan._id);
    setSelectedNetwork(plan.network);

    // Older plans may not have a productType value.
    // Treat those records as standard plans.
    setProductType(plan.productType || "standard");

    setSizeLabel(plan.sizeLabel);
    setSizeMB(String(plan.sizeMB));
    setPrice(String(plan.price));

    // Restore the optional stock value.
    setStock(
      plan.stock === null || plan.stock === undefined
        ? ""
        : String(plan.stock)
    );

    // Move the administrator's attention to the form.
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // Update a network's enabled setting.
  async function toggleNetwork(network: NetworkSetting) {
    try {
      setSaving(true);
      setMessage("");

      const response = await fetch("/api/admin/data-bundles", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          type: "network",

          // The API expects the network identifier in the "network" field.
          network: network._id,

          enabled: !network.enabled,
        }),
      });

      const data = (await response.json()) as ApiResponse;

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to update the network.");
      }

      // Inform the administrator about the successful change.
      showMessage(
        `${network.displayName} has been ${
          network.enabled ? "disabled" : "enabled"
        }.`,
        "success"
      );

      // Refresh network settings from the database.
      await loadData();
    } catch (error) {
      // Display any network update error.
      showMessage(
        error instanceof Error ? error.message : "Network update failed.",
        "error"
      );
    } finally {
      setSaving(false);
    }
  }

  // Update a plan's availability or storefront visibility.
  async function updatePlan(
    plan: DataPlan,
    changes: Partial<Pick<DataPlan, "available" | "enabled">>
  ) {
    try {
      setSaving(true);
      setMessage("");

      const response = await fetch("/api/admin/data-bundles", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          type: "plan",
          id: plan._id,
          ...changes,
        }),
      });

      const data = (await response.json()) as ApiResponse;

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to update the plan.");
      }

      // Confirm the successful plan update.
      showMessage("Data plan settings updated successfully.", "success");

      // Refresh the saved plans.
      await loadData();
    } catch (error) {
      // Display any plan update error.
      showMessage(
        error instanceof Error ? error.message : "Plan update failed.",
        "error"
      );
    } finally {
      setSaving(false);
    }
  }

  // Show a loading message while the initial API request is running.
  if (loading) {
    return (
      <section className="rounded-xl border border-gray-200 bg-white p-6">
        <p className="text-sm text-gray-600">
          Loading Data Bundles management...
        </p>
      </section>
    );
  }

  // Render the complete Data Bundles administrator interface.
  return (
    <div className="space-y-8">
      {/* Page heading and introduction. */}
      <section>
        <h1 className="text-2xl font-bold text-gray-900">
          Data Bundles Management
        </h1>

        <p className="mt-2 text-sm text-gray-600">
          Manage supported networks, bundle categories, sizes, prices and
          availability.
        </p>
      </section>

      {/* Display success and error messages. */}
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

      {/* Network settings section. */}
      <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="mb-5">
          <h2 className="text-lg font-semibold text-gray-900">
            Mobile Networks
          </h2>

          <p className="mt-1 text-sm text-gray-600">
            Enable or disable a network on the customer storefront.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {NETWORKS.map((network) => {
            // Find the saved settings for the current network.
            const setting = networks.find(
              (item) => item._id === network.key
            );

            return (
              <div
                key={network.key}
                className="rounded-lg border border-gray-200 p-4"
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-gray-900">
                      {network.label}
                    </h3>

                    <p className="mt-1 text-xs text-gray-500">
                      {setting?.enabled ? "Enabled" : "Disabled"}
                    </p>
                  </div>

                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      setting?.enabled
                        ? "bg-green-100 text-green-800"
                        : "bg-gray-100 text-gray-700"
                    }`}
                  >
                    {setting?.enabled ? "Active" : "Inactive"}
                  </span>
                </div>

                {/* Toggle the selected network's storefront availability. */}
                <button
                  type="button"
                  disabled={!setting || saving}
                  onClick={() => {
                    if (setting) void toggleNetwork(setting);
                  }}
                  className="mt-4 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {setting?.enabled ? "Disable Network" : "Enable Network"}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Add or edit a data plan. */}
      <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="mb-5">
          <h2 className="text-lg font-semibold text-gray-900">
            {editingPlanId ? "Edit Data Plan" : "Add New Data Plan"}
          </h2>

          <p className="mt-1 text-sm text-gray-600">
            Select the network and bundle category, then enter the bundle
            size and selling price.
          </p>
        </div>

        <form onSubmit={savePlan} className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            {/* Select the mobile network. */}
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-gray-700">
                Mobile Network
              </span>

              <select
                className={inputClass}
                value={selectedNetwork}
                onChange={(event) =>
                  handleNetworkChange(event.target.value as NetworkKey)
                }
                required
              >
                {NETWORKS.map((network) => (
                  <option key={network.key} value={network.key}>
                    {network.label}
                  </option>
                ))}
              </select>
            </label>

            {/* Show the product category selector only for AirtelTigo. */}
            {selectedNetwork === "airteltigo" && (
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-gray-700">
                  AirtelTigo Bundle Category
                </span>

                <select
                  className={inputClass}
                  value={productType}
                  onChange={(event) =>
                    setProductType(event.target.value as ProductType)
                  }
                  required
                >
                  <option value="ishare">AirtelTigo iShare</option>
                  <option value="bigtime">AirtelTigo BigTime</option>

                  {/* Keep older standard records editable. */}
                  {editingPlanId && productType === "standard" && (
                    <option value="standard">Standard (Legacy)</option>
                  )}
                </select>

                <span className="mt-1 block text-xs text-gray-500">
                  Choose which AirtelTigo product this bundle belongs to.
                </span>
              </label>
            )}

            {/* Enter the customer-facing bundle size. */}
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-gray-700">
                Bundle Size Label
              </span>

              <input
                className={inputClass}
                value={sizeLabel}
                onChange={(event) => setSizeLabel(event.target.value)}
                placeholder="Example: 5GB"
                maxLength={20}
                required
              />
            </label>

            {/* Enter the numeric bundle size in MB. */}
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-gray-700">
                Bundle Size in MB
              </span>

              <input
                className={inputClass}
                type="number"
                min="1"
                step="1"
                value={sizeMB}
                onChange={(event) => setSizeMB(event.target.value)}
                placeholder="Example: 5120"
                required
              />

              <span className="mt-1 block text-xs text-gray-500">
                Used to sort plans by bundle size.
              </span>
            </label>

            {/* Enter the selling price in Ghana cedis. */}
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-gray-700">
                Selling Price (GHS)
              </span>

              <input
                className={inputClass}
                type="number"
                min="0.01"
                step="0.01"
                value={price}
                onChange={(event) => setPrice(event.target.value)}
                placeholder="Example: 35.00"
                required
              />
            </label>

            {/* Allow optional stock tracking. */}
            <label className="block md:col-span-2">
              <span className="mb-1 block text-sm font-medium text-gray-700">
                Optional Stock Quantity
              </span>

              <input
                className={inputClass}
                type="number"
                min="0"
                step="1"
                value={stock}
                onChange={(event) => setStock(event.target.value)}
                placeholder="Leave empty if stock is not tracked"
              />

              <span className="mt-1 block text-xs text-gray-500">
                Leave empty if you do not want to track stock numerically.
              </span>
            </label>
          </div>

          {/* Save or cancel the plan form. */}
          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-orange-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving
                ? "Saving..."
                : editingPlanId
                  ? "Update Data Plan"
                  : "Add Data Plan"}
            </button>

            {/* Allow the administrator to cancel an existing edit. */}
            {editingPlanId && (
              <button
                type="button"
                disabled={saving}
                onClick={resetPlanForm}
                className="rounded-lg border border-gray-300 px-5 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
              >
                Cancel Editing
              </button>
            )}
          </div>
        </form>
      </section>

      {/* Display all saved plans. */}
      <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">
              Saved Data Plans
            </h2>

            <p className="mt-1 text-sm text-gray-600">
              {plans.length} plan{plans.length === 1 ? "" : "s"} currently
              registered.
            </p>
          </div>

          {/* Refresh the list from the database. */}
          <button
            type="button"
            onClick={() => void loadData()}
            disabled={saving}
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
          >
            Refresh Plans
          </button>
        </div>

        {/* Show an empty state when no plans exist. */}
        {plans.length === 0 ? (
          <div className="rounded-lg border border-dashed border-gray-300 p-8 text-center">
            <p className="font-medium text-gray-800">
              No data plans have been added yet.
            </p>

            <p className="mt-1 text-sm text-gray-500">
              Use the form above to add your first data bundle.
            </p>
          </div>
        ) : (
          /* Display saved plans in a horizontally scrollable table. */
          <div className="overflow-x-auto">
            <table className="w-full min-w-[800px] text-left text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-xs uppercase tracking-wide text-gray-500">
                  <th className="px-3 py-3">Network / Category</th>
                  <th className="px-3 py-3">Bundle</th>
                  <th className="px-3 py-3">Price</th>
                  <th className="px-3 py-3">Stock</th>
                  <th className="px-3 py-3">Availability</th>
                  <th className="px-3 py-3">Visibility</th>
                  <th className="px-3 py-3">Actions</th>
                </tr>
              </thead>

              <tbody>
                {plans.map((plan) => {
                  // Display a clear name for each network and category.
                  const networkName = getPlanNetworkName(
                    plan.network,
                    plan.productType || "standard"
                  );

                  return (
                    <tr
                      key={plan._id}
                      className="border-b border-gray-100 last:border-0"
                    >
                      {/* Show MTN, Telecel, AirtelTigo iShare, or BigTime. */}
                      <td className="px-3 py-4 font-medium text-gray-900">
                        {networkName}
                      </td>

                      {/* Show the administrator's bundle label. */}
                      <td className="px-3 py-4 text-gray-700">
                        {plan.sizeLabel}
                      </td>

                      {/* Display the selling price in Ghana cedis. */}
                      <td className="px-3 py-4 font-semibold text-gray-900">
                        GHS {plan.price.toFixed(2)}
                      </td>

                      {/* Display tracked or untracked stock. */}
                      <td className="px-3 py-4 text-gray-700">
                        {plan.stock === null || plan.stock === undefined
                          ? "Not tracked"
                          : plan.stock}
                      </td>

                      {/* Toggle whether customers can purchase this plan. */}
                      <td className="px-3 py-4">
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() =>
                            void updatePlan(plan, {
                              available: !plan.available,
                            })
                          }
                          className={`rounded-full px-3 py-1 text-xs font-semibold disabled:opacity-50 ${
                            plan.available
                              ? "bg-green-100 text-green-800"
                              : "bg-red-100 text-red-800"
                          }`}
                        >
                          {plan.available ? "Available" : "Unavailable"}
                        </button>
                      </td>

                      {/* Toggle whether the plan appears on the storefront. */}
                      <td className="px-3 py-4">
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() =>
                            void updatePlan(plan, {
                              enabled: !plan.enabled,
                            })
                          }
                          className={`rounded-full px-3 py-1 text-xs font-semibold disabled:opacity-50 ${
                            plan.enabled
                              ? "bg-blue-100 text-blue-800"
                              : "bg-gray-100 text-gray-700"
                          }`}
                        >
                          {plan.enabled ? "Visible" : "Hidden"}
                        </button>
                      </td>

                      {/* Load the selected plan into the editing form. */}
                      <td className="px-3 py-4">
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => editPlan(plan)}
                          className="font-semibold text-orange-700 hover:underline disabled:opacity-50"
                        >
                          Edit
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
