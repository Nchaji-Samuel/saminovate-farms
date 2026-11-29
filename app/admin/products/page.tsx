
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";

import { getAdminUser } from "@/lib/admin";
import AdminProducts from "@/components/AdminProducts";

async function AdminProductsContent() {
  await connection();

  const admin = await getAdminUser();

  if (!admin) {
    redirect("/account");
  }

  return (
    <main className="mx-auto min-h-screen max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <a
          href="/admin"
          className="text-sm font-medium text-orange-700 hover:underline"
        >
          Back to Admin Dashboard
        </a>

        <span className="rounded-full bg-orange-100 px-3 py-1 text-xs font-semibold text-orange-800">
          Administrator
        </span>
      </div>

      <AdminProducts />
    </main>
  );
}

export default function AdminProductsPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto min-h-screen max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <p className="text-sm text-gray-600">
            Loading product management...
          </p>
        </main>
      }
    >
      <AdminProductsContent />
    </Suspense>
  );
}
