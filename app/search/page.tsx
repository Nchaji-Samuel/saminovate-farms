import { Suspense } from "react";
import SearchResults from "@/components/SearchResults";

export default function SearchPage() {
  return (
    <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 p-4">
      <h1 className="text-3xl font-bold">Search</h1>
      <Suspense fallback={<p className="text-gray-600">Loading results...</p>}>
        <SearchResults />
      </Suspense>
    </main>
  );
}