"use client";

import Link from "next/link";
import { useSyncExternalStore, type ReactNode } from "react";
import { safeNext } from "@/lib/nextUrl";

type Props = {
  to: string;
  className?: string;
  children: ReactNode;
};

function subscribe(callback: () => void) {
  window.addEventListener("popstate", callback);

  return () => {
    window.removeEventListener("popstate", callback);
  };
}

function getSearch() {
  return window.location.search;
}

function getServerSearch() {
  return "";
}

export default function AuthLink({ to, className, children }: Props) {
  const search = useSyncExternalStore(
    subscribe,
    getSearch,
    getServerSearch
  );

  const raw = new URLSearchParams(search).get("next");
  const query = raw
    ? `?next=${encodeURIComponent(safeNext(raw))}`
    : "";

  return (
    <Link href={`${to}${query}`} className={className}>
      {children}
    </Link>
  );
}