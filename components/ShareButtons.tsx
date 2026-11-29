"use client";

import { useSyncExternalStore } from "react";

function subscribe(callback: () => void) {
  window.addEventListener("popstate", callback);
  window.addEventListener("hashchange", callback);

  return () => {
    window.removeEventListener("popstate", callback);
    window.removeEventListener("hashchange", callback);
  };
}

function getSnapshot() {
  return window.location.href;
}

function getServerSnapshot() {
  return "";
}

export default function ShareButtons({
  title,
}: {
  title: string;
}) {
  const url = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot
  );

  if (!url) return null;

  const encodedUrl = encodeURIComponent(url);
  const encodedTitle = encodeURIComponent(title);

  const links: [string, string][] = [
    [
      "WhatsApp",
      `https://wa.me/?text=${encodedTitle}%20${encodedUrl}`,
    ],
    [
      "Facebook",
      `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
    ],
    [
      "X",
      `https://twitter.com/intent/tweet?text=${encodedTitle}&url=${encodedUrl}`,
    ],
  ];

  return (
    <div>
      <p className="text-xs font-semibold tracking-wide text-gray-600">
        SHARE THIS PRODUCT
      </p>

      <div className="mt-2 flex flex-wrap gap-2">
        {links.map(([label, href]) => (
          <a
            key={label}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-full border border-gray-300 px-3 py-1 text-xs hover:bg-gray-50"
          >
            {label}
          </a>
        ))}
      </div>
    </div>
  );
}