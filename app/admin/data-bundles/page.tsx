
// Import Suspense for the administrator page loading fallback.
import { Suspense } from "react";

// Import redirect to protect the administrator page.
import { redirect } from "next/navigation";

// Import connection to ensure request-specific rendering.
import { connection } from "next/server";

// Import the administrator authentication helper.
import { getAdminUser } from "@/lib/admin";

// Import the Data Bundle plan management component.
import AdminDataBundles from "@/components/AdminDataBundles";

// Protect the Data Bundles management page.
// Only authenticated administrators are allowed to access this page.
async function AdminDataBundlesContent() {
  // Ensure this page is rendered using the current request context.
  await connection();

  // Retrieve the currently authenticated administrator.
  const admin = await getAdminUser();

  // Redirect anyone without administrator privileges.
  if (!admin) {
    redirect("/account");
  }

  // Render the Data Bundles management interface.
  return (
    <main className="mx-auto min-h-screen max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      {/* Provide navigation links for the administrator. */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-5">
          {/* Navigate back to the main administrator dashboard. */}
          <a
            href="/admin"
            className="text-sm font-medium text-orange-700 hover:underline"
          >
            Back to Admin Dashboard
          </a>

          {/* Open the administrator-only Data Bundle orders dashboard. */}
          <a
            href="/admin/data-bundles/orders"
            className="text-sm font-semibold text-orange-700 hover:underline"
          >
            View Customer Orders
          </a>
        </div>

        {/* Clearly identify this as an administrator-only section. */}
        <span className="rounded-full bg-orange-100 px-3 py-1 text-xs font-semibold text-orange-800">
          Administrator
        </span>
      </div>

      {/* Render the interactive network and data plan management component. */}
      <AdminDataBundles />
    </main>
  );
}

// Export the page with a loading fallback while administrator access is checked.
export default function AdminDataBundlesPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto min-h-screen max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <p className="text-sm text-gray-600">
            Loading Data Bundles management...
          </p>
        </main>
      }
    >
      <AdminDataBundlesContent />
    </Suspense>
  );
}
