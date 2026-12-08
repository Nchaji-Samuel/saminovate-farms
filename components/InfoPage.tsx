
import Link from "next/link";
import type { ReactNode } from "react";

type Props = {
  title: string;
  intro?: string;
  draft?: boolean;
  children: ReactNode;
};

export default function InfoPage({
  title,
  intro,
  draft = false,
  children,
}: Props) {
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 p-4">
      <nav aria-label="Breadcrumb" className="text-sm text-gray-600">
        <Link href="/" className="hover:underline">
          Home
        </Link>
        {" / "}
        <span className="text-gray-900">{title}</span>
      </nav>

      <article className="rounded-xl bg-white p-6 sm:p-8">
        <h1 className="text-3xl font-bold">{title}</h1>
        {intro && <p className="mt-2 text-gray-600">{intro}</p>}

        {draft && (
          <p className="mt-4 rounded bg-amber-50 p-3 text-sm text-amber-800">
            Draft: the return and refund timeframes have not yet been
            finalized. Please review and complete this policy before
            publishing it as final.
          </p>
        )}

        <div className="mt-6 space-y-4 text-gray-700 [&_a]:text-green-700 [&_a]:underline [&_h2]:mt-8 [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-gray-900 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-6">
          {children}
        </div>
      </article>
    </main>
  );
}
