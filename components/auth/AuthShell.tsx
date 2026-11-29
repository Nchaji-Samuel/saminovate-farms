import { Suspense, type ReactNode } from "react";
import AuthNotice from "./AuthNotice";

type Props = {
  title: string;
  subtitle: string;
  children: ReactNode;
};

export default function AuthShell({ title, subtitle, children }: Props) {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 items-center px-4 py-8">
      <div className="grid w-full overflow-hidden rounded-2xl bg-white shadow-lg lg:grid-cols-2">
        <aside className="hidden flex-col justify-between bg-green-800 p-10 text-white lg:flex">
          <div>
            <p className="text-2xl font-extrabold">Saminovate Farms</p>
            <h2 className="mt-10 text-3xl font-bold leading-tight">
              Fresh from the farm to your door.
            </h2>
            <p className="mt-3 text-green-100">
              Farm produce, fashion, appliances and more, all in one place.
            </p>
          </div>

          <ul className="space-y-3 text-sm text-green-50">
            <li className="flex items-center gap-2">
              <span aria-hidden="true">✓</span> Browse freely, no account needed
            </li>
            <li className="flex items-center gap-2">
              <span aria-hidden="true">✓</span> Fresh products from Northern Ghana
            </li>
            <li className="flex items-center gap-2">
              <span aria-hidden="true">✓</span> Prices in Ghana cedis (GH₵)
            </li>
          </ul>

          <p aria-hidden="true" className="text-6xl">
            🌽🐔🧈
          </p>
        </aside>

        <section className="p-6 sm:p-10">
          <p className="mb-6 text-xl font-extrabold text-green-700 lg:hidden">
            Saminovate Farms
          </p>
          <h1 className="text-3xl font-bold text-gray-900">{title}</h1>
          <p className="mt-1 text-sm text-gray-600">{subtitle}</p>
                    <div className="mt-6">
            <Suspense fallback={null}>
              <AuthNotice />
            </Suspense>
            {children}
          </div>
        </section>
      </div>
    </main>
  );
}