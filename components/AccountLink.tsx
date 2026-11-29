
"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

type User = {
  name: string;
  email: string;
  image?: string | null;
  provider: string;
  role: "customer" | "staff" | "admin";
};

function isSafeProfileImage(image?: string | null): boolean {
  if (!image) return false;

  try {
    const url = new URL(image);

    return (
      url.protocol === "https:" &&
      url.hostname === "res.cloudinary.com"
    );
  } catch {
    return false;
  }
}

export default function AccountLink() {
  const router = useRouter();
  const menuRef = useRef<HTMLDivElement>(null);

  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [accountError, setAccountError] = useState(false);
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const [failedImage, setFailedImage] = useState<string | null>(null);

  // Close the account menu when clicking outside or pressing Escape.
  useEffect(() => {
    if (!open) return;

    function handleOutsideInteraction(event: PointerEvent) {
      const menu = menuRef.current;

      if (menu && !menu.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener(
      "pointerdown",
      handleOutsideInteraction,
      true
    );

    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener(
        "pointerdown",
        handleOutsideInteraction,
        true
      );

      document.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  // Initial account check.
  useEffect(() => {
    let cancelled = false;

    async function checkAccount() {
      try {
        const response = await fetch("/api/auth/me", {
          cache: "no-store",
        });

        if (!response.ok) {
          throw new Error("Unable to check account.");
        }

        const data = await response.json();

        if (cancelled) return;

        setUser(data.user ?? null);
        setAccountError(false);
      } catch {
        if (cancelled) return;

        setAccountError(true);
        setUser(null);
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void checkAccount();

    return () => {
      cancelled = true;
    };
  }, []);

  // Retry account check.
  const loadUser = useCallback(async () => {
    setAccountError(false);

    try {
      const response = await fetch("/api/auth/me", {
        cache: "no-store",
      });

      if (!response.ok) {
        throw new Error("Unable to check account.");
      }

      const data = await response.json();

      setUser(data.user ?? null);
      setAccountError(false);
    } catch {
      setAccountError(true);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  async function signOut() {
    setSigningOut(true);
    setLogoutError("");

    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST",
      });

      if (!response.ok) {
        throw new Error("Sign out failed.");
      }

      setUser(null);
      setOpen(false);
      router.replace("/");
      router.refresh();
    } catch {
      setLogoutError("Unable to sign out. Please try again.");
    } finally {
      setSigningOut(false);
    }
  }

  const firstName = user?.name?.split(" ")[0] || "Account";

  const showProfileImage =
    user &&
    isSafeProfileImage(user.image) &&
    user.image !== failedImage;

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((previous) => !previous)}
        aria-expanded={open}
        aria-haspopup="true"
        aria-label="Open account menu"
        className="flex items-center gap-2 rounded-lg px-2 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-100"
      >
        <span
          aria-hidden="true"
          className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-green-100 text-green-800"
        >
          {showProfileImage ? (
            <Image
              src={user.image!}
              alt=""
              width={36}
              height={36}
              unoptimized
              referrerPolicy="no-referrer"
              onError={() => setFailedImage(user.image ?? null)}
              className="h-full w-full object-cover"
            />
          ) : (
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              className="h-6 w-6"
            >
              <circle cx="12" cy="8" r="4" />
              <path
                d="M4.5 21a7.5 7.5 0 0 1 15 0"
                strokeLinecap="round"
              />
            </svg>
          )}
        </span>

        <span className="hidden sm:inline">
          {loading ? "Account..." : user ? `Hi, ${firstName}` : "Account"}
        </span>

        <span aria-hidden="true" className="text-xs">
          ▾
        </span>
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 z-50 mt-2 w-64 rounded-xl border border-gray-200 bg-white p-3 shadow-xl"
        >
          {loading ? (
            <p className="p-3 text-sm text-gray-500">
              Checking your account...
            </p>
          ) : accountError ? (
            <div className="space-y-3 p-2">
              <p className="text-sm text-red-700">
                Unable to check your account.
              </p>

              <button
                type="button"
                onClick={() => {
                  setLoading(true);
                  void loadUser();
                }}
                className="text-sm font-semibold text-green-700 hover:underline"
              >
                Try again
              </button>
            </div>
          ) : user ? (
            <>
              <div className="border-b border-gray-100 px-3 pb-3">
                <p className="font-semibold text-gray-900">
                  {user.name}
                </p>

                <p className="break-all text-xs text-gray-500">
                  {user.email}
                </p>

                <p className="mt-1 text-xs capitalize text-gray-500">
                  {user.role} account
                </p>
              </div>

              <div className="space-y-1 py-2">
                <Link
                  href="/account"
                  role="menuitem"
                  onClick={() => setOpen(false)}
                  className="block rounded-lg px-3 py-2 text-sm hover:bg-gray-100"
                >
                  My Account &amp; Orders
                </Link>

                {user.role === "admin" && (
                  <Link
                    href="/admin"
                    role="menuitem"
                    onClick={() => setOpen(false)}
                    className="block rounded-lg px-3 py-2 text-sm font-semibold text-green-800 hover:bg-green-50"
                  >
                    Admin Dashboard
                  </Link>
                )}
              </div>

              {logoutError && (
                <p className="px-3 py-2 text-xs text-red-700">
                  {logoutError}
                </p>
              )}

              <button
                type="button"
                role="menuitem"
                disabled={signingOut}
                onClick={() => void signOut()}
                className="w-full rounded-lg px-3 py-2 text-left text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
              >
                {signingOut ? "Signing out..." : "Sign out"}
              </button>
            </>
          ) : (
            <div className="space-y-1">
              <Link
                href="/login"
                onClick={() => setOpen(false)}
                className="block rounded-lg px-3 py-2 text-sm font-semibold hover:bg-gray-100"
              >
                Sign in
              </Link>

              <Link
                href="/register"
                onClick={() => setOpen(false)}
                className="block rounded-lg px-3 py-2 text-sm hover:bg-gray-100"
              >
                Create an account
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
