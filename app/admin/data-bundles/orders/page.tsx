
// Import Suspense for the administrator page loading fallback.
import { Suspense } from "react";

// Import redirect to protect the administrator page.
import { redirect } from "next/navigation";

// Import connection to ensure request-specific rendering.
import { connection } from "next/server";

// Import the administrator authentication helper.
import { getAdminUser } from "@/lib/admin";

// Import the Data Bundle orders dashboard.
import AdminDataBundleOrders from "@/components/AdminDataBundleOrders";

// Protect the Data Bundle orders page.
async function AdminDataBundleOrdersContent() {
  // Ensure this page is rendered using the current request context.
  await connection();

  // Retrieve the authenticated administrator.
  const admin = await getAdminUser();

  // Redirect users without administrator access.
  if (!admin) {
    redirect("/account");
  }

  // Render the protected orders dashboard.
  return (
    <main className="mx-auto min-h-screen max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      {/* Provide navigation back to Data Bundle plan management. */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <a
          href="/admin/data-bundles"
          className="text-sm font-medium text-orange-700 hover:underline"
        >
          Back to Data Bundles Management
        </a>

        {/* Identify this as an administrator-only page. */}
        <span className="rounded-full bg-orange-100 px-3 py-1 text-xs font-semibold text-orange-800">
          Administrator
        </span>
      </div>

      {/* Display the Data Bundle orders dashboard. */}
      <AdminDataBundleOrders />
    </main>
  );
}

// Export the protected page with a loading fallback.
export default function AdminDataBundleOrdersPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto min-h-screen max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <p className="text-sm text-gray-600">
            Loading Data Bundle orders...
          </p>
        </main>
      }
    >
      <AdminDataBundleOrdersContent />
    </Suspense>
  );
}
