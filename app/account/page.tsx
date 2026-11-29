"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

type User = {
  name: string;
  email: string;
  provider: string;
};

type Order = {
  _id: string;
  items: {
    productId: number;
    name: string;
    unitPrice: number;
    quantity: number;
    subtotal: number;
  }[];
  itemsTotal: number;
  deliveryFee: number;
  total: number;
  currency: string;
  paymentStatus: string;
  orderStatus: string;
  paymentReference: string;
  createdAt: string;
};

export default function AccountPage() {
  const router = useRouter();

  const [user, setUser] = useState<User | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [ordersError, setOrdersError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadAccount() {
      try {
        const response = await fetch("/api/auth/me", {
          cache: "no-store",
        });

        if (!response.ok) {
          router.replace("/login");
          return;
        }

        const data = await response.json();

        if (!data.user) {
          router.replace("/login");
          return;
        }

        if (active) {
          setUser(data.user);
        }

        const ordersResponse = await fetch("/api/orders", {
          cache: "no-store",
        });

        if (!ordersResponse.ok) {
          throw new Error("Unable to load your orders.");
        }

        const ordersData = await ordersResponse.json();

        if (active) {
          setOrders(ordersData.orders ?? []);
        }
      } catch {
        if (active) {
          setOrdersError(
            "Unable to load your orders. Please try again."
          );
        }
      } finally {
        if (active) {
          setLoadingOrders(false);
        }
      }
    }

    loadAccount();

    return () => {
      active = false;
    };
  }, [router]);

  async function signOut() {
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
      });
    } finally {
      router.push("/");
      router.refresh();
    }
  }

  if (!user) {
    return (
      <main className="mx-auto w-full max-w-2xl flex-1 p-4">
        <p className="text-gray-600">Loading your account...</p>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 space-y-6 p-4">
      <h1 className="text-3xl font-bold">My account</h1>

      <section className="rounded-xl bg-white p-6 shadow-sm">
        <div className="flex items-center gap-4">
          <span
            aria-hidden="true"
            className="flex h-14 w-14 items-center justify-center rounded-full bg-green-700 text-2xl font-bold text-white"
          >
            {user.name.charAt(0).toUpperCase()}
          </span>

          <div className="min-w-0">
            <p className="break-words text-lg font-semibold">
              {user.name}
            </p>
            <p className="break-all text-sm text-gray-600">
              {user.email}
            </p>
            <p className="text-xs text-gray-500">
              Signed in with{" "}
              {user.provider === "google" ? "Google" : "email"}
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href="/cart"
            className="rounded-lg border border-gray-300 px-5 py-2 text-sm font-semibold hover:bg-gray-50"
          >
            View cart
          </Link>

          <button
            type="button"
            onClick={signOut}
            className="rounded-lg bg-green-700 px-5 py-2 text-sm font-semibold text-white hover:bg-green-800"
          >
            Sign out
          </button>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-bold">My Orders</h2>

        {loadingOrders && (
          <p className="text-gray-600">Loading your orders...</p>
        )}

        {ordersError && (
          <p className="rounded-lg bg-red-50 p-4 text-sm text-red-700">
            {ordersError}
          </p>
        )}

        {!loadingOrders && !ordersError && orders.length === 0 && (
          <div className="rounded-xl bg-white p-6 text-center shadow-sm">
            <p className="font-semibold">
              You haven&apos;t placed any orders yet.
            </p>
            <Link
              href="/"
              className="mt-4 inline-block font-semibold text-green-700 hover:underline"
            >
              Start shopping
            </Link>
          </div>
        )}

        {orders.map((order) => (
          <article
            key={order._id}
            className="space-y-3 rounded-xl bg-white p-5 shadow-sm"
          >
            <div className="flex flex-wrap justify-between gap-2">
              <div>
                <p className="font-semibold">
                  Order #{order.paymentReference}
                </p>
                <p className="text-sm text-gray-500">
                  {new Date(order.createdAt).toLocaleDateString()}
                </p>
              </div>

              <p className="font-bold">
                {order.currency} {order.total.toFixed(2)}
              </p>
            </div>

            <div className="space-y-1 text-sm text-gray-600">
              {order.items.map((item, index) => (
                <p key={`${item.productId}-${index}`}>
                  {item.name} × {item.quantity}
                </p>
              ))}
            </div>

            <div className="flex flex-wrap gap-2 text-xs">
              <span className="rounded-full bg-gray-100 px-3 py-1">
                Payment: {order.paymentStatus}
              </span>

              <span className="rounded-full bg-green-50 px-3 py-1 text-green-800">
                Order: {order.orderStatus}
              </span>
            </div>
          </article>
        ))}
      </section>
    </main>
  );
}