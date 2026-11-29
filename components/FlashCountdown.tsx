
"use client";

import { useSyncExternalStore } from "react";

function secondsLeft(): number {
  const now = new Date();
  const end = new Date(now);

  end.setHours(24, 0, 0, 0);

  return Math.max(
    0,
    Math.floor((end.getTime() - now.getTime()) / 1000)
  );
}

function subscribe(callback: () => void) {
  const interval = window.setInterval(callback, 1000);

  return () => window.clearInterval(interval);
}

function getSnapshot(): number {
  return secondsLeft();
}

function getServerSnapshot(): null {
  return null;
}

const pad = (number: number) => String(number).padStart(2, "0");

export default function FlashCountdown() {
  const seconds = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot
  );

  const text =
    seconds === null
      ? "--h : --m : --s"
      : `${pad(Math.floor(seconds / 3600))}h : ${pad(
          Math.floor((seconds % 3600) / 60)
        )}m : ${pad(seconds % 60)}s`;

  return (
    <span
      aria-label={
        seconds === null
          ? "Flash deals countdown loading"
          : `Flash deals end in ${text}`
      }
      className="rounded bg-white px-2 py-1 text-sm font-semibold text-red-700"
    >
      ⏱ {text}
    </span>
  );
}
