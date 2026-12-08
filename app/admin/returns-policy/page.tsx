import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";

import { getAdminUser } from "@/lib/admin";
import AdminReturnsPolicy from "@/components/AdminReturnsPolicy";

async function AdminReturnsPolicyContent() {
  await connection();

  const admin = await getAdminUser();

  if (!admin) {
    redirect("/account");
  }

  return (
    <main className="mx-auto min-h-screen max-w-5xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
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

      <AdminReturnsPolicy />
    </main>
  );
}

export default function AdminReturnsPolicyPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto min-h-screen max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
          <p className="text-sm text-gray-600">Loading returns policy...</p>
        </main>
      }
    >
      <AdminReturnsPolicyContent />
    </Suspense>
  );
}
