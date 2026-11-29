
"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";

const KEY = "sf_cart";
const MAX_QTY = 10;

export type CartLine = {
  id: number;
  qty: number;
};

type CartContextValue = {
  lines: CartLine[];
  count: number;
  ready: boolean;
  limitFor: (id: number) => number;
  add: (id: number, qty?: number) => void;
  setQty: (id: number, qty: number) => void;
  remove: (id: number) => void;
  clear: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);

const listeners = new Set<() => void>();

let memoryCart = "[]";

// Actual stock will be verified against MongoDB by the server.
function limitFor(id: number) {
  if (!Number.isSafeInteger(id) || id < 1) {
    return 0;
  }

  return MAX_QTY;
}

function clampQty(id: number, qty: number) {
  if (!Number.isFinite(qty)) return 1;

  return Math.min(
    limitFor(id),
    Math.max(1, Math.floor(qty))
  );
}

function parseCart(raw: string): CartLine[] {
  try {
    const parsed: unknown = JSON.parse(raw);

    if (!Array.isArray(parsed)) return [];

    const seen = new Set<number>();
    const out: CartLine[] = [];

    for (const item of parsed) {
      if (!item || typeof item !== "object") continue;

      const line = item as CartLine;

      if (
        Number.isSafeInteger(line.id) &&
        line.id > 0 &&
        Number.isSafeInteger(line.qty) &&
        line.qty > 0 &&
        !seen.has(line.id)
      ) {
        seen.add(line.id);

        out.push({
          id: line.id,
          qty: clampQty(line.id, line.qty),
        });
      }
    }

    return out.slice(0, 50);
  } catch {
    return [];
  }
}

function getCartSnapshot() {
  if (typeof window === "undefined") return "[]";

  try {
    memoryCart = localStorage.getItem(KEY) ?? "[]";
  } catch {
    // Use the in-memory cart if storage is unavailable.
  }

  return memoryCart;
}

function getServerSnapshot() {
  return "[]";
}

function subscribe(callback: () => void) {
  listeners.add(callback);

  if (typeof window !== "undefined") {
    window.addEventListener("storage", callback);
  }

  return () => {
    listeners.delete(callback);

    if (typeof window !== "undefined") {
      window.removeEventListener("storage", callback);
    }
  };
}

function saveCart(lines: CartLine[]) {
  memoryCart = JSON.stringify(lines);

  try {
    localStorage.setItem(KEY, memoryCart);
  } catch {
    // Cart remains available in memory for this visit.
  }

  listeners.forEach((listener) => listener());
}

export function CartProvider({
  children,
}: {
  children: ReactNode;
}) {
  const raw = useSyncExternalStore(
    subscribe,
    getCartSnapshot,
    getServerSnapshot
  );

  const ready = useSyncExternalStore(
    subscribe,
    () => true,
    () => false
  );

  const lines = useMemo(() => parseCart(raw), [raw]);

  const add = useCallback(
    (id: number, qty = 1) => {
      if (!Number.isSafeInteger(id) || id < 1) return;

      const existing = lines.find((line) => line.id === id);

      const next = existing
        ? lines.map((line) =>
            line.id === id
              ? {
                  ...line,
                  qty: clampQty(id, line.qty + qty),
                }
              : line
          )
        : [
            ...lines,
            {
              id,
              qty: clampQty(id, qty),
            },
          ];

      saveCart(next);
    },
    [lines]
  );

  const setQty = useCallback(
    (id: number, qty: number) => {
      saveCart(
        lines.map((line) =>
          line.id === id
            ? {
                ...line,
                qty: clampQty(id, qty),
              }
            : line
        )
      );
    },
    [lines]
  );

  const remove = useCallback(
    (id: number) => {
      saveCart(lines.filter((line) => line.id !== id));
    },
    [lines]
  );

  const clear = useCallback(() => {
    saveCart([]);
  }, []);

  const value = useMemo<CartContextValue>(
    () => ({
      lines,
      ready,
      count: lines.reduce(
        (sum, line) => sum + line.qty,
        0
      ),
      limitFor,
      add,
      setQty,
      remove,
      clear,
    }),
    [lines, ready, add, setQty, remove, clear]
  );

  return (
    <CartContext.Provider value={value}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);

  if (!ctx) {
    throw new Error(
      "useCart must be used inside CartProvider"
    );
  }

  return ctx;
}
