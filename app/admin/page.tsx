import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";

import { getAdminUser } from "@/lib/admin";
import { connectDB } from "@/lib/db";
import { Order } from "@/lib/models/Order";
import AdminOrderActions from "@/components/AdminOrderActions";
import AdminOrderTracking from "@/components/AdminOrderTracking";
import AdminSalesChart from "@/components/AdminSalesChart";
import { DataBundleOrder } from "@/lib/models/DataBundleOrder";

export default function AdminDashboard() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-7xl px-4 py-10">
          <p className="text-gray-600">
            Loading admin dashboard...
          </p>
        </main>
      }
    >
      <AdminDashboardContent />
    </Suspense>
  );
}

async function AdminDashboardContent() {
  await connection();

  const admin = await getAdminUser();

  if (!admin) {
    redirect("/account");
  }

  await connectDB();
  // Build a 30-day daily revenue series from confirmed payments.
  const chartEndDate = new Date();
  const chartStartDate = new Date(chartEndDate);
  chartStartDate.setDate(chartStartDate.getDate() - 29);
  chartStartDate.setHours(0, 0, 0, 0);

  const [storeSales, dataBundleSales] = await Promise.all([
    Order.find({
      paymentStatus: "paid",
      paidAt: { $gte: chartStartDate, $lte: chartEndDate },
    })
      .select("total paidAt")
      .lean(),

    DataBundleOrder.find({
      paymentStatus: "paid",
      paidAt: { $gte: chartStartDate, $lte: chartEndDate },
    })
      .select("total paidAt")
      .lean(),
  ]);

  const salesByDay = new Map<string, number>();

  for (let day = 0; day < 30; day++) {
    const date = new Date(chartStartDate);
    date.setDate(date.getDate() + day);
    salesByDay.set(date.toISOString().slice(0, 10), 0);
  }

  for (const sale of [...storeSales, ...dataBundleSales]) {
    if (!sale.paidAt) continue;

    const key = new Date(sale.paidAt).toISOString().slice(0, 10);

    if (salesByDay.has(key)) {
      salesByDay.set(
        key,
        (salesByDay.get(key) ?? 0) + sale.total
      );
    }
  }

  const salesChartPoints = Array.from(salesByDay.entries()).map(
    ([dateKey, revenue]) => ({
      label: new Date(`${dateKey}T00:00:00.000Z`).toLocaleDateString(
        "en-GH",
        { day: "numeric", month: "short", timeZone: "UTC" }
      ),
      revenue,
    })
  );

  const orders = await Order.find({})
    .select(
      "customerName customerEmail customerPhone deliveryAddress deliveryRegion deliveryDistrict total currency paymentStatus inventoryDeducted inventoryReviewRequired orderStatus createdAt trackingLocation estimatedDeliveryAt trackingHistory"
    )
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();

  const totalOrders = orders.length;

  const paidOrders = orders.filter(
    (order) => order.paymentStatus === "paid"
  ).length;

  const pendingOrders = orders.filter(
    (order) => order.paymentStatus === "pending"
  ).length;

  const inventoryReviewOrders = orders.filter(
    (order) =>
      order.inventoryReviewRequired === true ||
      (order.paymentStatus === "paid" &&
        order.inventoryDeducted !== true)
  ).length;

  const totalRevenue = orders
    .filter((order) => order.paymentStatus === "paid")
    .reduce((sum, order) => sum + order.total, 0);

  const inventoryDeductedOrders = orders.filter(
    (order) => order.inventoryDeducted === true
  ).length;

  return (
    <main className="mx-auto max-w-7xl px-4 py-10">
      <div className="mb-8">
        <p className="text-sm font-medium text-gray-500">
          Store administration
        </p>

        <h1 className="mt-2 text-3xl font-bold">
          Admin Dashboard
        </h1>

        <p className="mt-2 text-gray-600">
          Welcome, {admin.name}. Manage and monitor your store orders.
        </p>
      </div>

      <section className="mb-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <a
          href="/admin/products"
          className="rounded-xl border border-gray-200 p-5 transition hover:border-orange-500 hover:bg-orange-50"
        >
          <h2 className="font-semibold text-gray-900">
            Product Management
          </h2>

          <p className="mt-2 text-sm text-gray-600">
            Add, edit and manage your store products and images.
          </p>

          <span className="mt-3 inline-block text-sm font-semibold text-orange-700">
            Manage Products {"\u2192"}
          </span>
        </a>

        <a
          href="/admin/homepage"
          className="rounded-xl border border-gray-200 p-5 transition hover:border-orange-500 hover:bg-orange-50"
        >
          <h2 className="font-semibold text-gray-900">
            Homepage Image Management
          </h2>

          <p className="mt-2 text-sm text-gray-600">
            Upload and manage your six promotional tile images and four hero banners.
          </p>

          <span className="mt-3 inline-block text-sm font-semibold text-orange-700">
            Manage Homepage Images {"\u2192"}
          </span>
        </a>

        <a
          href="/admin/footer"
          className="rounded-xl border border-gray-200 p-5 transition hover:border-orange-500 hover:bg-orange-50"
        >
          <h2 className="font-semibold text-gray-900">
            Footer Settings
          </h2>

          <p className="mt-2 text-sm text-gray-600">
            Edit store contact details and footer links.
          </p>

          <span className="mt-3 inline-block text-sm font-semibold text-orange-700">
            Manage Footer {"\u2192"}
          </span>
        </a>
        <a
          href="/admin/returns-policy"
          className="rounded-xl border border-gray-200 p-5 transition hover:border-orange-500 hover:bg-orange-50"
        >
          <h2 className="font-semibold text-gray-900">
            Returns Policy
          </h2>

          <p className="mt-2 text-sm text-gray-600">
            Edit return conditions, exclusions and refund information customers see.
          </p>

          <span className="mt-3 inline-block text-sm font-semibold text-orange-700">
            Manage Returns Policy {"\u2192"}
          </span>
        </a>
        <a
          href="/admin/categories"
          className="rounded-xl border border-gray-200 p-5 transition hover:border-orange-500 hover:bg-orange-50"
        >
          <h2 className="font-semibold text-gray-900">
            Category Management
          </h2>

          <p className="mt-2 text-sm text-gray-600">
            Add, edit and organize your product and service categories.
          </p>

          <span className="mt-3 inline-block text-sm font-semibold text-orange-700">
            Manage Categories {"\u2192"}
          </span>
        </a>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-xl border p-5">
          <p className="text-sm text-gray-500">Recent orders</p>
          <p className="mt-2 text-2xl font-bold">{totalOrders}</p>
        </div>

        <div className="rounded-xl border p-5">
          <p className="text-sm text-gray-500">Paid orders</p>
          <p className="mt-2 text-2xl font-bold">{paidOrders}</p>
        </div>

        <div className="rounded-xl border p-5">
          <p className="text-sm text-gray-500">Pending payments</p>
          <p className="mt-2 text-2xl font-bold">{pendingOrders}</p>
        </div>

        <div className="rounded-xl border p-5">
          <p className="text-sm text-gray-500">
            Inventory deducted
          </p>
          <p className="mt-2 text-2xl font-bold">
            {inventoryDeductedOrders}
          </p>
        </div>

        <div className="rounded-xl border p-5">
          <p className="text-sm text-gray-500">
            Inventory review required
          </p>
          <p className="mt-2 text-2xl font-bold text-amber-700">
            {inventoryReviewOrders}
          </p>
        </div>

        <div className="rounded-xl border p-5">
          <p className="text-sm text-gray-500">
            Revenue from recent orders
          </p>
          <p className="mt-2 text-2xl font-bold">
            GHC {totalRevenue.toLocaleString("en-GH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
        </div>
      </section>

      <AdminSalesChart points={salesChartPoints} />

      <section className="mt-10">
        <h2 className="mb-4 text-xl font-semibold">
          Recent orders
        </h2>

        <div className="overflow-x-auto rounded-xl border">
          <table className="w-full min-w-[1450px] text-left text-sm">
            <thead className="bg-gray-50">
              <tr>
                <th className="p-4">Customer</th>
                <th className="p-4">Delivery details</th>
                <th className="p-4">Amount</th>
                <th className="p-4">Payment</th>
                <th className="p-4">Inventory</th>
                <th className="p-4">Order status</th>
                <th className="p-4">Date</th>
                <th className="p-4">Action</th>
              </tr>
            </thead>

            <tbody>
              {orders.map((order) => {
                const needsInventoryReview =
                  order.inventoryReviewRequired === true ||
                  (order.paymentStatus === "paid" &&
                    order.inventoryDeducted !== true);

                return (
                  <tr
                    key={String(order._id)}
                    className="border-t align-top"
                  >
                    <td className="p-4">
                      <p className="font-semibold text-gray-900">
                        {order.customerName}
                      </p>

                      <p className="mt-1 text-gray-500">
                        {order.customerEmail}
                      </p>

                      <p className="mt-1 font-medium text-gray-700">
                        {order.customerPhone || "Phone not provided"}
                      </p>
                    </td>

                    <td className="p-4">
                      <div className="space-y-1">
                        <p className="font-semibold text-gray-900">
                          {order.deliveryDistrict
                            ? `${order.deliveryDistrict}, `
                            : ""}
                          {order.deliveryRegion || "Region not provided"}
                        </p>

                        <p className="max-w-[260px] whitespace-normal text-gray-600">
                          {order.deliveryAddress || "Address not provided"}
                        </p>
                      </div>
                    </td>

                    <td className="p-4 whitespace-nowrap">
                      {order.currency} {order.total.toFixed(2)}
                    </td>

                    <td className="p-4 capitalize">
                      {order.paymentStatus}
                    </td>

                    <td className="p-4">
                      {needsInventoryReview ? (
                        <span className="font-semibold text-amber-700">
                          Review required
                        </span>
                      ) : order.inventoryDeducted ? (
                        <span className="font-medium text-green-700">
                          Deducted
                        </span>
                      ) : (
                        <span className="font-medium text-gray-500">
                          Not deducted
                        </span>
                      )}
                    </td>

                    <td className="p-4 capitalize">
                      {order.orderStatus}
                    </td>

                    <td className="p-4 whitespace-nowrap">
                      {new Date(order.createdAt).toLocaleDateString(
                        "en-GH"
                      )}
                    </td>

                    <td className="p-4">
                      <AdminOrderActions
                        orderId={String(order._id)}
                        orderStatus={order.orderStatus}
                        paymentStatus={order.paymentStatus}
                        inventoryDeducted={order.inventoryDeducted}
                        inventoryReviewRequired={
                          order.inventoryReviewRequired
                        }
                      />

                      <AdminOrderTracking
                        orderId={String(order._id)}
                        orderStatus={order.orderStatus}
                        paymentStatus={order.paymentStatus}
                        trackingLocation={order.trackingLocation ?? ""}
                        estimatedDeliveryAt={
                          order.estimatedDeliveryAt
                            ? new Date(
                                order.estimatedDeliveryAt
                              ).toISOString()
                            : null
                        }
                      />
                    </td>
                  </tr>
                );
              })}

              {orders.length === 0 && (
                <tr>
                  <td
                    colSpan={8}
                    className="p-8 text-center text-gray-500"
                  >
                    No orders have been placed yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
